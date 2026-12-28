const Product = require('../models/Product');
const Category = require('../models/Category');
const Subcategory = require('../models/Subcategory');
const { uploadToCloudinary, deleteFromCloudinary } = require('../middleware/uploadMiddleware');

/**
 * Helper to generate URL-friendly slug
 */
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
 * @desc    Get all products with filtering, search, sorting, and pagination
 * @route   GET /api/products
 * @access  Public (Filters to active unless admin passes all=true)
 */
const getProducts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(500, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const query = {};

    // By default, public customers only see active products
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    const showAll = isAdmin && req.query.all === 'true';

    if (!showAll) {
      query.$or = [{ status: 'active' }, { active: true }];
    } else if (req.query.status) {
      query.status = req.query.status;
    }

    // Category filter (support categoryId or slug)
    if (req.query.category || req.query.categoryId) {
      const catVal = (req.query.category || req.query.categoryId).trim();
      query.categoryId = catVal;
    }

    // Subcategory filter
    if (req.query.subcategory || req.query.subcategoryId) {
      query.subcategoryId = (req.query.subcategory || req.query.subcategoryId).trim();
    }

    // Search query across name, description, brand, material, and tags
    if (req.query.search || req.query.q) {
      const searchPattern = new RegExp((req.query.search || req.query.q).trim(), 'i');
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { name: searchPattern },
          { description: searchPattern },
          { brand: searchPattern },
          { material: searchPattern },
          { baseSku: searchPattern },
          { sku: searchPattern },
        ],
      });
    }

    // Price range filters
    if (req.query.minPrice != null || req.query.maxPrice != null) {
      query.$and = query.$and || [];
      const priceFilter = {};
      if (req.query.minPrice != null && !isNaN(Number(req.query.minPrice))) {
        priceFilter.$gte = Number(req.query.minPrice);
      }
      if (req.query.maxPrice != null && !isNaN(Number(req.query.maxPrice))) {
        priceFilter.$lte = Number(req.query.maxPrice);
      }
      query.$and.push({
        $or: [{ basePrice: priceFilter }, { price: priceFilter }],
      });
    }

    // Stock availability filter
    if (req.query.inStock === 'true' || req.query.available === 'true') {
      query.stockQuantity = { $gt: 0 };
    }

    // Flags: featured, bestsellers, new arrivals
    if (req.query.featured === 'true' || req.query.isFeatured === 'true') {
      query.isFeatured = true;
    }

    if (req.query.bestseller === 'true' || req.query.isBestseller === 'true') {
      query.isBestseller = true;
    }

    if (req.query.isNew === 'true' || req.query.newArrival === 'true') {
      query.isNew = true;
    }

    // Sorting
    let sortOptions = { createdAt: -1 }; // default: newest
    const sort = req.query.sort;
    if (sort === 'price-asc' || sort === 'price_asc' || sort === 'priceLow') {
      sortOptions = { basePrice: 1 };
    } else if (sort === 'price-desc' || sort === 'price_desc' || sort === 'priceHigh') {
      sortOptions = { basePrice: -1 };
    } else if (sort === 'newest') {
      sortOptions = { createdAt: -1 };
    } else if (sort === 'name_asc' || sort === 'name-asc') {
      sortOptions = { name: 1 };
    } else if (sort === 'name-desc') {
      sortOptions = { name: -1 };
    } else if (sort === 'rating') {
      sortOptions = { rating: -1, reviewCount: -1 };
    } else if (sort === 'bestseller') {
      sortOptions = { isBestseller: -1, reviewCount: -1 };
    }

    const total = await Product.countDocuments(query);
    const products = await Product.find(query).sort(sortOptions).skip(skip).limit(limit);

    res.status(200).json({
      success: true,
      count: products.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single product by ID (matches custom string id or ObjectId)
 * @route   GET /api/products/:id
 * @access  Public
 */
const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let product = await Product.findOne({ id });
    if (!product && id.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(id);
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID '${id}' not found.`,
      });
    }

    // Public cannot view inactive products
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    if (!isAdmin && product.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Product is currently not available.',
      });
    }

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single product by slug
 * @route   GET /api/products/slug/:slug
 * @access  Public
 */
const getProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const cleanSlug = slug.toLowerCase().trim();

    const product = await Product.findOne({ slug: cleanSlug });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with slug '${slug}' not found.`,
      });
    }

    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    if (!isAdmin && product.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Product is currently not available.',
      });
    }

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new product
 * @route   POST /api/products
 * @access  Private/Admin
 */
const createProduct = async (req, res, next) => {
  const uploadedPublicIds = [];

  try {
    const {
      name,
      slug,
      description,
      categoryId,
      subcategoryId,
      brand,
      material,
      basePrice,
      price,
      comparePrice,
      mrp,
      baseSku,
      sku,
      status,
      isFeatured,
      isBestseller,
      isNew,
      featured,
      bestseller,
      newArrival,
      dimensions,
      weight,
      warranty,
      features,
      availableColors,
      seoTitle,
      seoDescription,
    } = req.body;

    // Parse specifications object (sent as JSON string in FormData or direct body fields)
    const SPEC_KEYS = [
      'material', 'dimensions', 'weight', 'capacity', 'laptopCompatibility',
      'compartments', 'pockets', 'closureType', 'strapType', 'handleType',
      'waterResistance', 'suitableFor', 'carryingStyle',
      'additionalSpecifications', 'additionalSpecs',
    ];
    let parsedSpecifications = {};
    if (req.body.specifications) {
      try {
        const rawSpecs = typeof req.body.specifications === 'string'
          ? JSON.parse(req.body.specifications)
          : req.body.specifications;
        if (rawSpecs && typeof rawSpecs === 'object' && !Array.isArray(rawSpecs)) {
          Object.entries(rawSpecs).forEach(([k, v]) => {
            parsedSpecifications[k] = typeof v === 'string' ? v.trim() : v ?? '';
          });
        }
      } catch {
        parsedSpecifications = {};
      }
    }
    SPEC_KEYS.forEach((key) => {
      if (req.body[key] !== undefined && parsedSpecifications[key] === undefined) {
        parsedSpecifications[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key] ?? '';
      }
    });
    const resolvedAdditional = parsedSpecifications.additionalSpecifications ?? parsedSpecifications.additionalSpecs;
    if (resolvedAdditional !== undefined) {
      parsedSpecifications.additionalSpecifications = resolvedAdditional;
      parsedSpecifications.additionalSpecs = resolvedAdditional;
    }

    if (!name || (!basePrice && !price) || !categoryId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide product name, category ID, and base price.',
      });
    }

    // Category existence validation
    const cleanCategoryId = categoryId.trim();
    let category = await Category.findOne({
      $or: [{ id: cleanCategoryId }, { slug: cleanCategoryId }],
    });
    if (!category && cleanCategoryId.match(/^[0-9a-fA-F]{24}$/)) {
      category = await Category.findById(cleanCategoryId);
    }
    if (!category) {
      return res.status(400).json({
        success: false,
        message: `Category '${categoryId}' does not exist.`,
      });
    }

    // Subcategory existence validation (if provided)
    if (subcategoryId && subcategoryId.trim()) {
      const cleanSubcategoryId = subcategoryId.trim();
      let subcategory = await Subcategory.findOne({
        $or: [{ id: cleanSubcategoryId }, { slug: cleanSubcategoryId }],
      });
      if (!subcategory && cleanSubcategoryId.match(/^[0-9a-fA-F]{24}$/)) {
        subcategory = await Subcategory.findById(cleanSubcategoryId);
      }
      if (!subcategory) {
        return res.status(400).json({
          success: false,
          message: `Subcategory '${subcategoryId}' does not exist.`,
        });
      }
    }

    // Parse variants from JSON string (sent as FormData)
    let parsedVariants = [];
    if (req.body.variants) {
      try {
        parsedVariants =
          typeof req.body.variants === 'string'
            ? JSON.parse(req.body.variants)
            : req.body.variants;
        if (!Array.isArray(parsedVariants)) parsedVariants = [];
      } catch {
        parsedVariants = [];
      }
    }

    // Upload new product-level files to Cloudinary
    const cloudinaryImages = [];
    const productFiles = req.files?.images || [];
    if (productFiles.length > 0) {
      for (const file of productFiles) {
        const result = await uploadToCloudinary(file.buffer);
        uploadedPublicIds.push(result.publicId);
        cloudinaryImages.push({ url: result.url, publicId: result.publicId });
      }
    }

    // Upload variant-specific files to Cloudinary and map via manifest
    const variantFiles = req.files?.variantImages || [];
    let variantImageManifest = [];
    if (req.body.variantImageManifest) {
      try {
        variantImageManifest = JSON.parse(req.body.variantImageManifest);
      } catch {
        variantImageManifest = [];
      }
    }
    const variantUploadedImages = {}; // { variantId: [{ url, publicId }] }
    for (let i = 0; i < variantFiles.length; i++) {
      const file = variantFiles[i];
      const manifestEntry = variantImageManifest.find((m) => m.fileIndex === i);
      const varId = manifestEntry?.variantId;
      if (!varId) continue;
      const result = await uploadToCloudinary(file.buffer);
      uploadedPublicIds.push(result.publicId);
      if (!variantUploadedImages[varId]) variantUploadedImages[varId] = [];
      variantUploadedImages[varId].push({ url: result.url, publicId: result.publicId });
    }

    // Parse any direct images or existingImages sent in body
    let directImages = [];
    const rawImages = req.body.existingImages || req.body.images;
    if (rawImages) {
      try {
        const parsed = typeof rawImages === 'string' ? JSON.parse(rawImages) : rawImages;
        if (Array.isArray(parsed)) {
          directImages = parsed
            .map((img) =>
              typeof img === 'string'
                ? { url: img, publicId: '' }
                : { url: img.url, publicId: img.publicId || '' }
            )
            .filter((img) => !!img.url);
        }
      } catch {
        if (typeof rawImages === 'string' && rawImages.startsWith('http')) {
          directImages = [{ url: rawImages, publicId: '' }];
        }
      }
    }

    const finalImages = [...directImages, ...cloudinaryImages];

    // Attach uploaded variant images and synchronize primary image (independent galleries)
    if (parsedVariants.length > 0) {
      parsedVariants.forEach((v) => {
        if (!v.id) {
          v.id = `var-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        }

        if (Array.isArray(v.images)) {
          v.images = v.images
            .map((img) =>
              typeof img === 'string'
                ? { url: img, publicId: '' }
                : { url: img.url, publicId: img.publicId || '' }
            )
            .filter((img) => !!img.url);
        } else {
          v.images = [];
        }

        const uploadedForVariant = variantUploadedImages[v.id] || [];
        if (uploadedForVariant.length > 0) {
          v.images.push(...uploadedForVariant);
        }

        if (v.images.length > 0) {
          v.image = v.images[0].url;
          v.imagePublicId = v.images[0].publicId || '';
        } else if (v.image) {
          v.images = [{ url: v.image, publicId: v.imagePublicId || '' }];
        }
      });
    }

    // Determine slug
    let finalSlug = slug ? slugify(slug) : slugify(name);
    const slugExists = await Product.findOne({ slug: finalSlug });
    if (slugExists) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
    }

    const productData = {
      id: req.body.id || `prod-${Date.now()}`,
      name: name.trim(),
      slug: finalSlug,
      description: description || '',
      categoryId: cleanCategoryId,
      subcategoryId: subcategoryId ? subcategoryId.trim() : '',
      brand: brand ? brand.trim() : 'KILLEON BAGS',
      material: material || '',
      basePrice: Number(basePrice ?? price),
      price: Number(price ?? basePrice),
      comparePrice: Number(comparePrice ?? mrp ?? 0),
      mrp: Number(mrp ?? comparePrice ?? 0),
      baseSku: (baseSku || sku || `KB-PRD-${Date.now().toString().slice(-6)}`).trim(),
      sku: (sku || baseSku || `KB-PRD-${Date.now().toString().slice(-6)}`).trim(),
      status: status || 'active',
      isFeatured: Boolean(isFeatured ?? featured),
      isBestseller: Boolean(isBestseller ?? bestseller),
      isNew: Boolean(isNew ?? newArrival),
      dimensions: dimensions || '',
      weight: weight || '',
      warranty: warranty || '1-Year Limited Bag Warranty',
      features: Array.isArray(features) ? features : [],
      availableColors: Array.isArray(availableColors) ? availableColors : [],
      images: finalImages,
      seoTitle: seoTitle || `${name} | KILLEON BAGS Luxury`,
      seoDescription: seoDescription || (description ? description.slice(0, 160) : ''),
      specifications: parsedSpecifications,
      variants: parsedVariants,
    };

    let product;
    try {
      product = await Product.create(productData);
    } catch (dbError) {
      // Roll back Cloudinary uploads if DB save fails
      await Promise.allSettled(uploadedPublicIds.map((pid) => deleteFromCloudinary(pid)));
      throw dbError;
    }

    // Increment Category itemCount
    await Category.findOneAndUpdate(
      { $or: [{ id: cleanCategoryId }, { slug: cleanCategoryId }] },
      { $inc: { itemCount: 1 } }
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      product,
    });
  } catch (error) {
    if (uploadedPublicIds.length > 0) {
      await Promise.allSettled(uploadedPublicIds.map((pid) => deleteFromCloudinary(pid)));
    }
    if (error.isCloudinary || error.http_code || error.statusCode === 502) {
      return res.status(502).json({
        success: false,
        message: `Cloudinary media upload failed upstream: ${error.message}`,
        providerStatus: error.http_code || 502,
        providerDetails: error.providerDetails || null,
      });
    }
    next(error);
  }
};

/**
 * @desc    Update an existing product
 * @route   PUT /api/products/:id
 * @access  Private/Admin
 */
const updateProduct = async (req, res, next) => {
  const newlyUploadedPublicIds = [];

  try {
    const { id } = req.params;

    let product = await Product.findOne({ id });
    if (!product && id.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(id);
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID '${id}' not found.`,
      });
    }

    // Check slug uniqueness if slug is being updated
    if (req.body.slug && req.body.slug !== product.slug) {
      const cleanSlug = slugify(req.body.slug);
      const existing = await Product.findOne({ slug: cleanSlug, _id: { $ne: product._id } });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: `Product slug '${cleanSlug}' is already taken by another product.`,
        });
      }
      product.slug = cleanSlug;
    }

    // Validate categoryId if being updated
    if (req.body.categoryId) {
      const catId = req.body.categoryId.trim();
      let category = await Category.findOne({ $or: [{ id: catId }, { slug: catId }] });
      if (!category && catId.match(/^[0-9a-fA-F]{24}$/)) {
        category = await Category.findById(catId);
      }
      if (!category) {
        return res.status(400).json({
          success: false,
          message: `Category '${catId}' does not exist.`,
        });
      }
      if (product.categoryId && product.categoryId !== catId) {
        await Category.findOneAndUpdate(
          { $or: [{ id: product.categoryId }, { slug: product.categoryId }] },
          { $inc: { itemCount: -1 } }
        );
        await Category.findOneAndUpdate(
          { $or: [{ id: catId }, { slug: catId }] },
          { $inc: { itemCount: 1 } }
        );
      }
      product.categoryId = catId;
    }

    // Validate subcategoryId if being updated
    if (req.body.subcategoryId !== undefined) {
      const subId = req.body.subcategoryId ? req.body.subcategoryId.trim() : '';
      if (subId) {
        let subcategory = await Subcategory.findOne({ $or: [{ id: subId }, { slug: subId }] });
        if (!subcategory && subId.match(/^[0-9a-fA-F]{24}$/)) {
          subcategory = await Subcategory.findById(subId);
        }
        if (!subcategory) {
          return res.status(400).json({
            success: false,
            message: `Subcategory '${subId}' does not exist.`,
          });
        }
        product.subcategoryId = subId;
      } else {
        product.subcategoryId = '';
      }
    }

    // ── Handle image removals ──────────────────────────────────────────────
    let removeImageIds = req.body.removeImageIds;
    if (removeImageIds) {
      if (typeof removeImageIds === 'string') {
        try {
          removeImageIds = JSON.parse(removeImageIds);
        } catch {
          removeImageIds = [removeImageIds];
        }
      }
      if (Array.isArray(removeImageIds) && removeImageIds.length > 0) {
        // Delete from Cloudinary if it's a publicId
        await Promise.allSettled(
          removeImageIds
            .filter((pid) => pid && !pid.startsWith('http'))
            .map((pid) => deleteFromCloudinary(pid))
        );
        product.images = product.images.filter(
          (img) => !removeImageIds.includes(img.publicId) && !removeImageIds.includes(img.url)
        );

        if (Array.isArray(product.variants)) {
          product.variants.forEach((v) => {
            if (Array.isArray(v.images)) {
              v.images = v.images.filter(
                (img) => !removeImageIds.includes(img.publicId) && !removeImageIds.includes(img.url)
              );
            }
            if (removeImageIds.includes(v.imagePublicId) || removeImageIds.includes(v.image)) {
              if (v.images && v.images.length > 0) {
                v.image = v.images[0].url;
                v.imagePublicId = v.images[0].publicId || '';
              } else {
                v.image = '';
                v.imagePublicId = '';
              }
            }
          });
        }
      }
    }

    // ── Parse variants if explicitly passed in body ────────────────────────
    if (req.body.variants !== undefined) {
      let parsedVariants = req.body.variants;
      if (typeof parsedVariants === 'string') {
        try {
          parsedVariants = JSON.parse(parsedVariants);
        } catch {
          parsedVariants = product.variants;
        }
      }
      if (Array.isArray(parsedVariants)) {
        product.variants = parsedVariants;
        product.markModified('variants');
        if (parsedVariants.length > 0 && req.body.stockQuantity === undefined) {
          product.stockQuantity = parsedVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0);
        }
      }
    }

    // ── Upload new product-level images and append ───────────────────────────
    const productFiles = req.files?.images || [];
    if (productFiles.length > 0) {
      for (const file of productFiles) {
        const result = await uploadToCloudinary(file.buffer);
        newlyUploadedPublicIds.push(result.publicId);
        product.images.push({ url: result.url, publicId: result.publicId });
      }
    }

    // ── Upload variant-specific images and map via manifest ─────────────────
    const variantFiles = req.files?.variantImages || [];
    let variantImageManifest = [];
    if (req.body.variantImageManifest) {
      try {
        variantImageManifest = JSON.parse(req.body.variantImageManifest);
      } catch {
        variantImageManifest = [];
      }
    }
    const variantUploadedImages = {};
    for (let i = 0; i < variantFiles.length; i++) {
      const file = variantFiles[i];
      const manifestEntry = variantImageManifest.find((m) => m.fileIndex === i);
      const varId = manifestEntry?.variantId;
      if (!varId) continue;
      const result = await uploadToCloudinary(file.buffer);
      newlyUploadedPublicIds.push(result.publicId);
      if (!variantUploadedImages[varId]) variantUploadedImages[varId] = [];
      variantUploadedImages[varId].push({ url: result.url, publicId: result.publicId });
    }

    // ── Merge uploaded variant images into their matching variants ──────────
    if (Object.keys(variantUploadedImages).length > 0 && Array.isArray(product.variants)) {
      product.variants.forEach((v) => {
        const varId = v.id;
        const uploadedForVariant = variantUploadedImages[varId];
        if (uploadedForVariant && uploadedForVariant.length > 0) {
          if (!v.images || !Array.isArray(v.images)) v.images = [];
          v.images = v.images
            .map((img) =>
              typeof img === 'string'
                ? { url: img, publicId: '' }
                : { url: img.url || img, publicId: img.publicId || '' }
            )
            .filter((img) => !!img.url);
          v.images.push(...uploadedForVariant);
          v.image = typeof v.images[0] === 'object' ? v.images[0].url : (v.images[0] || '');
          v.imagePublicId = typeof v.images[0] === 'object' ? (v.images[0].publicId || '') : '';
        }
      });
      product.markModified('variants');
    }

    // ── Assign updatable scalar/array fields ───────────────────────────────
    const fieldsToUpdate = [
      'name',
      'description',
      'brand',
      'material',
      'basePrice',
      'price',
      'comparePrice',
      'mrp',
      'baseSku',
      'sku',
      'status',
      'isFeatured',
      'isBestseller',
      'isNew',
      'featured',
      'bestseller',
      'newArrival',
      'dimensions',
      'weight',
      'warranty',
      'features',
      'availableColors',
      'seoTitle',
      'seoDescription',
      'rating',
      'reviewCount',
      'stockQuantity',
      'specifications',
    ];

    fieldsToUpdate.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (['features', 'availableColors', 'specifications'].includes(field) && typeof req.body[field] === 'string') {
          try {
            const parsed = JSON.parse(req.body[field]);
            if (field === 'specifications' && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              const cleanedSpecs = {};
              Object.entries(parsed).forEach(([k, v]) => {
                cleanedSpecs[k] = typeof v === 'string' ? v.trim() : v ?? '';
              });
              const addSpec = cleanedSpecs.additionalSpecifications ?? cleanedSpecs.additionalSpecs;
              if (addSpec !== undefined) {
                cleanedSpecs.additionalSpecifications = addSpec;
                cleanedSpecs.additionalSpecs = addSpec;
              }
              product.specifications = cleanedSpecs;
              product.markModified('specifications');
            } else {
              product[field] = parsed;
            }
          } catch {
            // keep existing
          }
        } else {
          if (field === 'specifications' && req.body[field] && typeof req.body[field] === 'object' && !Array.isArray(req.body[field])) {
            const cleanedSpecs = {};
            Object.entries(req.body[field]).forEach(([k, v]) => {
              cleanedSpecs[k] = typeof v === 'string' ? v.trim() : v ?? '';
            });
            const addSpec = cleanedSpecs.additionalSpecifications ?? cleanedSpecs.additionalSpecs;
            if (addSpec !== undefined) {
              cleanedSpecs.additionalSpecifications = addSpec;
              cleanedSpecs.additionalSpecs = addSpec;
            }
            product.specifications = cleanedSpecs;
            product.markModified('specifications');
          } else {
            product[field] = req.body[field];
          }
        }
      }
    });

    // Keep dual-compatibility alias fields in sync when either side is updated
    if (req.body.basePrice !== undefined && req.body.price === undefined) product.price = product.basePrice;
    if (req.body.price !== undefined && req.body.basePrice === undefined) product.basePrice = product.price;
    if (req.body.comparePrice !== undefined && req.body.mrp === undefined) product.mrp = product.comparePrice;
    if (req.body.mrp !== undefined && req.body.comparePrice === undefined) product.comparePrice = product.mrp;
    if (req.body.baseSku !== undefined && req.body.sku === undefined) product.sku = product.baseSku;
    if (req.body.sku !== undefined && req.body.baseSku === undefined) product.baseSku = product.sku;
    if (req.body.isFeatured !== undefined && req.body.featured === undefined) product.featured = product.isFeatured;
    if (req.body.featured !== undefined && req.body.isFeatured === undefined) product.isFeatured = product.featured;
    if (req.body.isBestseller !== undefined && req.body.bestseller === undefined) product.bestseller = product.isBestseller;
    if (req.body.bestseller !== undefined && req.body.isBestseller === undefined) product.isBestseller = product.bestseller;
    if (req.body.isNew !== undefined && req.body.newArrival === undefined) product.newArrival = product.isNew;
    if (req.body.newArrival !== undefined && req.body.isNew === undefined) product.isNew = product.newArrival;

    const updatedProduct = await product.save();

    res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      product: updatedProduct,
    });
  } catch (error) {
    if (newlyUploadedPublicIds.length > 0) {
      await Promise.allSettled(newlyUploadedPublicIds.map((pid) => deleteFromCloudinary(pid)));
    }
    if (error.isCloudinary || error.http_code || error.statusCode === 502) {
      return res.status(502).json({
        success: false,
        message: `Cloudinary media upload failed upstream: ${error.message}`,
        providerStatus: error.http_code || 502,
        providerDetails: error.providerDetails || null,
      });
    }
    next(error);
  }
};

/**
 * @desc    Delete a product and its Cloudinary images
 * @route   DELETE /api/products/:id
 * @access  Private/Admin
 */
const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    let product = await Product.findOne({ id });
    if (!product && id.match(/^[0-9a-fA-F]{24}$/)) {
      product = await Product.findById(id);
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product with ID '${id}' not found.`,
      });
    }

    // Collect all unique Cloudinary publicIds across product images and variant images
    const publicIdsToDelete = new Set();

    if (Array.isArray(product.images)) {
      for (const img of product.images) {
        if (img && typeof img === 'object' && img.publicId) {
          publicIdsToDelete.add(img.publicId);
        }
      }
    }

    if (Array.isArray(product.variants)) {
      for (const variant of product.variants) {
        if (variant.imagePublicId) {
          publicIdsToDelete.add(variant.imagePublicId);
        }
        if (Array.isArray(variant.images)) {
          for (const vImg of variant.images) {
            if (vImg && typeof vImg === 'object' && vImg.publicId) {
              publicIdsToDelete.add(vImg.publicId);
            }
          }
        }
      }
    }

    // Delete all collected public IDs safely from Cloudinary
    if (publicIdsToDelete.size > 0) {
      await Promise.allSettled(
        Array.from(publicIdsToDelete).map((pid) => deleteFromCloudinary(pid))
      );
    }

    const categoryId = product.categoryId;
    await product.deleteOne();

    // Decrement category item count
    if (categoryId) {
      await Category.findOneAndUpdate(
        { $or: [{ id: categoryId }, { slug: categoryId }] },
        { $inc: { itemCount: -1 } }
      );
    }

    res.status(200).json({
      success: true,
      message: `Product '${product.name}' has been deleted.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
};
