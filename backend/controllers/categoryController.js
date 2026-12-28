const Category = require('../models/Category');
const Product = require('../models/Product');
const Subcategory = require('../models/Subcategory');
const { uploadToCloudinary, deleteFromCloudinary } = require('../middleware/uploadMiddleware');

const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');

/**
 * @desc    Get all categories
 * @route   GET /api/categories
 * @access  Public
 */
const getCategories = async (req, res, next) => {
  try {
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    const query = {};

    if (!isAdmin || req.query.status) {
      query.status = req.query.status || 'active';
    }

    const categories = await Category.find(query).sort({ order: 1, createdAt: 1 });

    // Dynamically update product counts
    const counts = await Product.aggregate([
      { $match: { $or: [{ status: 'active' }, { active: true }] } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]);

    const countMap = counts.reduce((acc, curr) => {
      acc[curr._id] = curr.count;
      return acc;
    }, {});

    const enrichedCategories = categories.map((cat) => {
      const plain = cat.toObject();
      plain.itemCount = countMap[cat.id] ?? countMap[cat.slug] ?? plain.itemCount ?? 0;
      return plain;
    });

    res.status(200).json({
      success: true,
      count: enrichedCategories.length,
      categories: enrichedCategories,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single category by ID or Slug
 * @route   GET /api/categories/:id
 * @access  Public
 */
const getCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let category = await Category.findOne({ $or: [{ id }, { slug: id }] });
    if (!category && id.match(/^[0-9a-fA-F]{24}$/)) {
      category = await Category.findById(id);
    }

    if (!category) {
      return res.status(404).json({
        success: false,
        message: `Category '${id}' not found.`,
      });
    }

    res.status(200).json({
      success: true,
      category,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new category
 * @route   POST /api/categories
 * @access  Private/Admin
 */
const createCategory = async (req, res, next) => {
  try {
    const { name, slug, description, status, featured, isFeatured, order } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Please provide category name.',
      });
    }

    const cleanSlug = slug ? slugify(slug) : slugify(name);
    const existing = await Category.findOne({
      $or: [{ name: name.trim() }, { slug: cleanSlug }],
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A category with this name or slug already exists.',
      });
    }

    let image = req.body.image || req.body.imageUrl || '';
    let imageUrl = req.body.imageUrl || req.body.image || '';
    let imagePublicId = req.body.imagePublicId || '';

    if (req.file) {
      const uploadRes = await uploadToCloudinary(req.file.buffer, 'killeon-bags/categories');
      image = uploadRes.url;
      imageUrl = uploadRes.url;
      imagePublicId = uploadRes.publicId;
    }

    const category = await Category.create({
      id: req.body.id || cleanSlug,
      name: name.trim(),
      slug: cleanSlug,
      description: description || '',
      image,
      imageUrl,
      imagePublicId,
      status: status || 'active',
      featured: Boolean(featured ?? isFeatured),
      isFeatured: Boolean(isFeatured ?? featured),
      order: Number(order) || 0,
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      category,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing category
 * @route   PUT /api/categories/:id
 * @access  Private/Admin
 */
const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    let category = await Category.findOne({ $or: [{ id }, { slug: id }] });
    if (!category && id.match(/^[0-9a-fA-F]{24}$/)) {
      category = await Category.findById(id);
    }

    if (!category) {
      return res.status(404).json({
        success: false,
        message: `Category '${id}' not found.`,
      });
    }

    if (req.body.name && req.body.name !== category.name) {
      const existingName = await Category.findOne({
        name: req.body.name.trim(),
        _id: { $ne: category._id },
      });
      if (existingName) {
        return res.status(400).json({
          success: false,
          message: 'Another category already exists with this name.',
        });
      }
      category.name = req.body.name.trim();
    }

    if (req.body.slug && req.body.slug !== category.slug) {
      const cleanSlug = slugify(req.body.slug);
      const existingSlug = await Category.findOne({
        slug: cleanSlug,
        _id: { $ne: category._id },
      });
      if (existingSlug) {
        return res.status(400).json({
          success: false,
          message: 'Another category already exists with this slug.',
        });
      }
      category.slug = cleanSlug;
    }

    if (req.body.description !== undefined) category.description = req.body.description;
    
    if (req.file) {
      const uploadRes = await uploadToCloudinary(req.file.buffer, 'killeon-bags/categories');
      if (category.imagePublicId) {
        await deleteFromCloudinary(category.imagePublicId).catch(() => {});
      }
      category.image = uploadRes.url;
      category.imageUrl = uploadRes.url;
      category.imagePublicId = uploadRes.publicId;
    } else {
      if (req.body.image !== undefined) category.image = req.body.image;
      if (req.body.imageUrl !== undefined) category.imageUrl = req.body.imageUrl;
    }

    if (req.body.status !== undefined) category.status = req.body.status;
    if (req.body.featured !== undefined || req.body.isFeatured !== undefined) {
      category.featured = Boolean(req.body.featured ?? req.body.isFeatured);
      category.isFeatured = category.featured;
    }
    if (req.body.order !== undefined) category.order = Number(req.body.order);

    const updated = await category.save();

    res.status(200).json({
      success: true,
      message: 'Category updated successfully.',
      category: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete category (prevents unsafe deletion if products use it)
 * @route   DELETE /api/categories/:id
 * @access  Private/Admin
 */
const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    let category = await Category.findOne({ $or: [{ id }, { slug: id }] });
    if (!category && id.match(/^[0-9a-fA-F]{24}$/)) {
      category = await Category.findById(id);
    }

    if (!category) {
      return res.status(404).json({
        success: false,
        message: `Category '${id}' not found.`,
      });
    }

    // Safety check: Prevent deletion if products belong to this category
    const productCount = await Product.countDocuments({
      $or: [{ categoryId: category.id }, { categoryId: category.slug }],
    });

    if (productCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete category '${category.name}' because it contains ${productCount} assigned products. Reassign or delete those products first.`,
      });
    }

    // Also remove subcategories linked to this category
    await Subcategory.deleteMany({
      $or: [{ categoryId: category.id }, { categoryId: category.slug }],
    });

    if (category.imagePublicId) {
      await deleteFromCloudinary(category.imagePublicId).catch(() => {});
    }

    await category.deleteOne();

    res.status(200).json({
      success: true,
      message: `Category '${category.name}' has been deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
