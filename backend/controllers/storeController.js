const Store = require('../models/Store');
const { uploadToCloudinary, deleteFromCloudinary } = require('../middleware/uploadMiddleware');

/**
 * @desc    Get all stores (optional city & status filter)
 * @route   GET /api/stores
 * @access  Public
 */
const getStores = async (req, res, next) => {
  try {
    const query = {};

    if (req.query.city) {
      query.city = new RegExp(req.query.city.trim(), 'i');
    }

    if (req.query.status) {
      query.status = req.query.status;
    }

    const stores = await Store.find(query).sort({ city: 1, name: 1 });

    res.status(200).json({
      success: true,
      count: stores.length,
      stores,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single store by ID
 * @route   GET /api/stores/:id
 * @access  Public
 */
const getStoreById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let store = await Store.findOne({ id });
    if (!store && id.match(/^[0-9a-fA-F]{24}$/)) {
      store = await Store.findById(id);
    }

    if (!store) {
      return res.status(404).json({
        success: false,
        message: `Store '${id}' not found.`,
      });
    }

    res.status(200).json({
      success: true,
      store,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new store location
 * @route   POST /api/stores
 * @access  Private/Admin
 */
const createStore = async (req, res, next) => {
  try {
    const {
      name,
      address,
      city,
      state,
      pincode,
      phone,
      email,
      openingHours,
      status,
      mapUrl,
      mapQuery,
      coordinates,
      isDemo,
    } = req.body;

    if (!name || !address || !city || !state) {
      return res.status(400).json({
        success: false,
        message: 'Please provide store name, address, city, and state.',
      });
    }

    let mainImage = req.body.mainImage || req.body.imageUrl || '';
    let imageUrl = req.body.imageUrl || req.body.mainImage || '';
    let mainImagePublicId = req.body.mainImagePublicId || '';
    let galleryImages = Array.isArray(req.body.galleryImages)
      ? req.body.galleryImages
      : (typeof req.body.galleryImages === 'string' ? JSON.parse(req.body.galleryImages || '[]') : []);
    let galleryImageAssets = [];

    // Handle uploaded mainImage
    if (req.files?.mainImage?.[0]) {
      const uploadRes = await uploadToCloudinary(req.files.mainImage[0].buffer, 'killeon-bags/stores');
      mainImage = uploadRes.url;
      imageUrl = uploadRes.url;
      mainImagePublicId = uploadRes.publicId;
    }

    // Handle uploaded galleryImages
    if (req.files?.galleryImages && req.files.galleryImages.length > 0) {
      for (const file of req.files.galleryImages) {
        const uploadRes = await uploadToCloudinary(file.buffer, 'killeon-bags/stores');
        galleryImages.push(uploadRes.url);
        galleryImageAssets.push({ url: uploadRes.url, publicId: uploadRes.publicId });
      }
    }

    const store = await Store.create({
      id: req.body.id || `store-${Date.now()}`,
      name: name.trim(),
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode || '',
      phone: phone || '',
      email: email || '',
      openingHours: openingHours || 'Mon – Sun: 10:30 AM – 9:00 PM',
      mainImage,
      imageUrl,
      mainImagePublicId,
      galleryImages,
      galleryImageAssets,
      status: status || 'active',
      mapUrl: mapUrl || '',
      mapQuery: mapQuery || '',
      coordinates: coordinates || { lat: null, lng: null },
      isDemo: isDemo !== undefined ? Boolean(isDemo) : false,
    });

    res.status(201).json({
      success: true,
      message: 'Store location created successfully.',
      store,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a store location
 * @route   PUT /api/stores/:id
 * @access  Private/Admin
 */
const updateStore = async (req, res, next) => {
  try {
    const { id } = req.params;

    let store = await Store.findOne({ id });
    if (!store && id.match(/^[0-9a-fA-F]{24}$/)) {
      store = await Store.findById(id);
    }

    if (!store) {
      return res.status(404).json({
        success: false,
        message: `Store '${id}' not found.`,
      });
    }

    // Handle mainImage file upload
    if (req.files?.mainImage?.[0]) {
      const uploadRes = await uploadToCloudinary(req.files.mainImage[0].buffer, 'killeon-bags/stores');
      if (store.mainImagePublicId) {
        await deleteFromCloudinary(store.mainImagePublicId).catch(() => {});
      }
      store.mainImage = uploadRes.url;
      store.imageUrl = uploadRes.url;
      store.mainImagePublicId = uploadRes.publicId;
    }

    // Handle galleryImages file uploads
    if (req.files?.galleryImages && req.files.galleryImages.length > 0) {
      if (!Array.isArray(store.galleryImages)) store.galleryImages = [];
      if (!Array.isArray(store.galleryImageAssets)) store.galleryImageAssets = [];
      for (const file of req.files.galleryImages) {
        const uploadRes = await uploadToCloudinary(file.buffer, 'killeon-bags/stores');
        store.galleryImages.push(uploadRes.url);
        store.galleryImageAssets.push({ url: uploadRes.url, publicId: uploadRes.publicId });
      }
    }

    const fields = [
      'name',
      'address',
      'city',
      'state',
      'pincode',
      'phone',
      'email',
      'openingHours',
      'status',
      'mapUrl',
      'mapQuery',
      'coordinates',
      'isDemo',
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        store[f] = req.body[f];
      }
    });

    if (req.body.mainImage !== undefined && !req.files?.mainImage) {
      store.mainImage = req.body.mainImage;
      store.imageUrl = req.body.mainImage;
    }

    const updated = await store.save();

    res.status(200).json({
      success: true,
      message: `Store '${store.name}' updated successfully.`,
      store: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a store location
 * @route   DELETE /api/stores/:id
 * @access  Private/Admin
 */
const deleteStore = async (req, res, next) => {
  try {
    const { id } = req.params;

    let store = await Store.findOne({ id });
    if (!store && id.match(/^[0-9a-fA-F]{24}$/)) {
      store = await Store.findById(id);
    }

    if (!store) {
      return res.status(404).json({
        success: false,
        message: `Store '${id}' not found.`,
      });
    }

    // Delete Cloudinary assets
    if (store.mainImagePublicId) {
      await deleteFromCloudinary(store.mainImagePublicId).catch(() => {});
    }
    if (Array.isArray(store.galleryImageAssets)) {
      for (const asset of store.galleryImageAssets) {
        if (asset.publicId) {
          await deleteFromCloudinary(asset.publicId).catch(() => {});
        }
      }
    }

    await store.deleteOne();

    res.status(200).json({
      success: true,
      message: `Store '${store.name}' deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStores,
  getStoreById,
  createStore,
  updateStore,
  deleteStore,
};
