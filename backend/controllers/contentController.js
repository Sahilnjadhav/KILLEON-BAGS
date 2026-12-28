const Content = require('../models/Content');
const { uploadToCloudinary, deleteFromCloudinary } = require('../middleware/uploadMiddleware');

/**
 * @desc    Get all website content sections
 * @route   GET /api/content
 * @access  Public
 */
const getAllContent = async (req, res, next) => {
  try {
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    const query = {};

    if (!isAdmin) {
      query.status = 'published';
    }

    const contents = await Content.find(query);

    // Return as key-indexed dictionary for easy frontend consumption
    const contentMap = contents.reduce((acc, curr) => {
      acc[curr.key] = curr.data;
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      count: contents.length,
      contents,
      contentMap,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get specific content section by key (e.g. homepage, about, faqs, settings)
 * @route   GET /api/content/:key
 * @access  Public
 */
const getContentByKey = async (req, res, next) => {
  try {
    const { key } = req.params;
    const cleanKey = key.toLowerCase().trim();

    const content = await Content.findOne({ key: cleanKey });

    if (!content) {
      return res.status(404).json({
        success: false,
        message: `Content section '${cleanKey}' not found.`,
      });
    }

    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    if (!isAdmin && content.status !== 'published') {
      return res.status(404).json({
        success: false,
        message: `Content section '${cleanKey}' is in draft mode.`,
      });
    }

    res.status(200).json({
      success: true,
      key: content.key,
      title: content.title,
      status: content.status,
      lastUpdated: content.lastUpdated,
      data: content.data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update or create content section (Admin)
 * @route   PUT /api/content/:key
 * @access  Private/Admin
 */
const updateContent = async (req, res, next) => {
  try {
    const { key } = req.params;
    const cleanKey = key.toLowerCase().trim();
    const { title, status = 'published' } = req.body;
    let data = req.body.data;

    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        // keep as is
      }
    }

    if (!data) {
      return res.status(400).json({
        success: false,
        message: 'Please provide content data object.',
      });
    }

    // Handle mediaFiles uploads via mediaManifest
    const mediaFiles = req.files?.mediaFiles || [];
    let mediaManifest = [];
    if (req.body.mediaManifest) {
      try {
        mediaManifest = typeof req.body.mediaManifest === 'string'
          ? JSON.parse(req.body.mediaManifest)
          : req.body.mediaManifest;
      } catch {
        mediaManifest = [];
      }
    }

    // Allowed content image field paths for security
    const ALLOWED_CONTENT_IMAGE_PATHS = [
      'hero.heroImage',
      'promoBanner.image',
      'heroImage',
      'logoUrl',
      'bannerImage',
      'workshopImage',
      'hero.promoBanner.image',
      'image',
    ];

    if (mediaFiles.length > 0 && Array.isArray(mediaManifest)) {
      for (let i = 0; i < mediaFiles.length; i++) {
        const file = mediaFiles[i];
        const entry = mediaManifest.find((m) => m.fileIndex === i);
        if (!entry || !entry.fieldPath) continue;

        if (!ALLOWED_CONTENT_IMAGE_PATHS.includes(entry.fieldPath)) {
          continue; // Disallow non-whitelisted paths
        }

        const folder = cleanKey === 'settings' ? 'killeon-bags/branding' : 'killeon-bags/website-content';
        const uploadRes = await uploadToCloudinary(file.buffer, folder);

        // Safely set property in data (supports dot notation like 'hero.heroImage')
        const parts = entry.fieldPath.split('.');
        let target = data;
        for (let p = 0; p < parts.length - 1; p++) {
          if (!target[parts[p]]) target[parts[p]] = {};
          target = target[parts[p]];
        }
        target[parts[parts.length - 1]] = uploadRes.url;

        // Also save publicId if publicIdField provided
        if (entry.publicIdField) {
          const idParts = entry.publicIdField.split('.');
          let idTarget = data;
          for (let p = 0; p < idParts.length - 1; p++) {
            if (!idTarget[idParts[p]]) idTarget[idParts[p]] = {};
            idTarget = idTarget[idParts[p]];
          }
          idTarget[idParts[idParts.length - 1]] = uploadRes.publicId;
        }
      }
    }

    let content = await Content.findOne({ key: cleanKey });

    if (content) {
      if (title) content.title = title;
      content.status = status;
      content.lastUpdated = new Date();
      content.data = data;
      await content.save();
    } else {
      content = await Content.create({
        key: cleanKey,
        title: title || `${cleanKey.charAt(0).toUpperCase() + cleanKey.slice(1)} Content`,
        status,
        lastUpdated: new Date(),
        data,
      });
    }

    res.status(200).json({
      success: true,
      message: `Content section '${cleanKey}' saved successfully.`,
      content,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllContent,
  getContentByKey,
  updateContent,
};
