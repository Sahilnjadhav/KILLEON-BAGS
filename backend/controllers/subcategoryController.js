const Subcategory = require('../models/Subcategory');
const Product = require('../models/Product');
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
 * @desc    Get all subcategories (optional category filter)
 * @route   GET /api/subcategories
 * @access  Public
 */
const getSubcategories = async (req, res, next) => {
  try {
    const query = {};
    if (req.query.category || req.query.categoryId) {
      query.categoryId = (req.query.category || req.query.categoryId).trim();
    }

    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    if (!isAdmin || req.query.status) {
      query.status = req.query.status || 'active';
    }

    const subcategories = await Subcategory.find(query).sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      count: subcategories.length,
      subcategories,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single subcategory by ID or slug
 * @route   GET /api/subcategories/:id
 * @access  Public
 */
const getSubcategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let subcategory = await Subcategory.findOne({ $or: [{ id }, { slug: id }] });
    if (!subcategory && id.match(/^[0-9a-fA-F]{24}$/)) {
      subcategory = await Subcategory.findById(id);
    }

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: `Subcategory '${id}' not found.`,
      });
    }

    res.status(200).json({
      success: true,
      subcategory,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new subcategory
 * @route   POST /api/subcategories
 * @access  Private/Admin
 */
const createSubcategory = async (req, res, next) => {
  try {
    const { categoryId, name, slug, description, status } = req.body;

    if (!categoryId || !name) {
      return res.status(400).json({
        success: false,
        message: 'Please provide parent category ID and subcategory name.',
      });
    }

    const cleanSlug = slug ? slugify(slug) : slugify(name);

    // Check duplicate in same category
    const existing = await Subcategory.findOne({ categoryId: categoryId.trim(), slug: cleanSlug });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A subcategory with this slug already exists under this category.',
      });
    }

    let image = req.body.image || '';
    let imagePublicId = req.body.imagePublicId || '';

    if (req.file) {
      const uploadRes = await uploadToCloudinary(req.file.buffer, 'killeon-bags/subcategories');
      image = uploadRes.url;
      imagePublicId = uploadRes.publicId;
    }

    const subcategory = await Subcategory.create({
      id: req.body.id || `sub-${Date.now()}`,
      categoryId: categoryId.trim(),
      name: name.trim(),
      slug: cleanSlug,
      description: description || '',
      image,
      imagePublicId,
      status: status || 'active',
    });

    res.status(201).json({
      success: true,
      message: 'Subcategory created successfully.',
      subcategory,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing subcategory
 * @route   PUT /api/subcategories/:id
 * @access  Private/Admin
 */
const updateSubcategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    let subcategory = await Subcategory.findOne({ $or: [{ id }, { slug: id }] });
    if (!subcategory && id.match(/^[0-9a-fA-F]{24}$/)) {
      subcategory = await Subcategory.findById(id);
    }

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: `Subcategory '${id}' not found.`,
      });
    }

    if (req.body.name) subcategory.name = req.body.name.trim();
    if (req.body.categoryId) subcategory.categoryId = req.body.categoryId.trim();
    if (req.body.slug) subcategory.slug = slugify(req.body.slug);
    if (req.body.description !== undefined) subcategory.description = req.body.description;
    
    if (req.file) {
      const uploadRes = await uploadToCloudinary(req.file.buffer, 'killeon-bags/subcategories');
      if (subcategory.imagePublicId) {
        await deleteFromCloudinary(subcategory.imagePublicId).catch(() => {});
      }
      subcategory.image = uploadRes.url;
      subcategory.imagePublicId = uploadRes.publicId;
    } else if (req.body.image !== undefined) {
      subcategory.image = req.body.image;
    }

    if (req.body.status !== undefined) subcategory.status = req.body.status;

    const updated = await subcategory.save();

    res.status(200).json({
      success: true,
      message: 'Subcategory updated successfully.',
      subcategory: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a subcategory (prevent if products use it)
 * @route   DELETE /api/subcategories/:id
 * @access  Private/Admin
 */
const deleteSubcategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    let subcategory = await Subcategory.findOne({ $or: [{ id }, { slug: id }] });
    if (!subcategory && id.match(/^[0-9a-fA-F]{24}$/)) {
      subcategory = await Subcategory.findById(id);
    }

    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: `Subcategory '${id}' not found.`,
      });
    }

    // Safety check: verify no products are assigned to this subcategory
    const productCount = await Product.countDocuments({
      $or: [{ subcategoryId: subcategory.id }, { subcategoryId: subcategory.slug }],
    });

    if (productCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete subcategory '${subcategory.name}' because ${productCount} products are assigned to it.`,
      });
    }

    if (subcategory.imagePublicId) {
      await deleteFromCloudinary(subcategory.imagePublicId).catch(() => {});
    }

    await subcategory.deleteOne();

    res.status(200).json({
      success: true,
      message: `Subcategory '${subcategory.name}' deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSubcategories,
  getSubcategoryById,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
};
