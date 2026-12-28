/**
 * Upload Routes – KILLEON BAGS
 *
 * Standalone image upload endpoints used by the admin panel for hero images,
 * CMS content, branding, and other non-product assets.
 *
 * SECURITY: Both endpoints require a valid admin JWT token.
 *   - protect      → verifies JWT and attaches req.user
 *   - requireAdmin → ensures role is 'admin' or 'superadmin'
 *
 * Product / category / store images go through their own dedicated routes
 * which also apply these guards — no duplicate routes here.
 */

const express = require('express');
const router  = express.Router();

const { protect }      = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const {
  uploadSingle,
  uploadProductImages,
} = require('../middleware/uploadMiddleware');
const {
  uploadSingleImage,
  uploadMultipleImages,
} = require('../controllers/uploadController');

/**
 * POST /api/upload/single
 * Upload one image to Cloudinary.
 *
 * Form field : image  (required)
 * Body param : folder (optional — validated against allowlist server-side)
 */
router.post(
  '/single',
  protect,
  requireAdmin,
  uploadSingle,
  uploadSingleImage
);

/**
 * POST /api/upload/multiple
 * Upload multiple images to Cloudinary in one request.
 *
 * Form fields: images (up to 10), variantImages (up to 30)
 * Body param : folder (optional — validated against allowlist server-side)
 *
 * Uses upload.fields() — req.files is an object of arrays.
 * The controller flattens them before uploading.
 */
router.post(
  '/multiple',
  protect,
  requireAdmin,
  uploadProductImages,
  uploadMultipleImages
);

module.exports = router;
