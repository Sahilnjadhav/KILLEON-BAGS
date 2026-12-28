/**
 * Upload Controller – KILLEON BAGS
 *
 * Handles standalone image upload requests (not tied to product/category/store
 * creation). Used by the admin panel for things like hero images, branding
 * assets, and CMS content images.
 *
 * Both endpoints require authentication + admin role (enforced in uploadRoutes.js).
 */

const { uploadToCloudinary, deleteFromCloudinary, sanitizeFolder } = require('../middleware/uploadMiddleware');

// ─── POST /api/upload/single ──────────────────────────────────────────────────

/**
 * Upload a single image to Cloudinary.
 *
 * Request: multipart/form-data
 *   - field  : image (required)
 *   - body   : folder (optional, validated against allowlist)
 *
 * Response: { success, message, image: { url, publicId, ... } }
 */
const uploadSingleImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select an image file to upload.',
      });
    }

    // Caller may hint a folder; sanitizeFolder validates it against the allowlist
    const rawFolder = req.body?.folder || req.query?.folder || '';
    const folder = sanitizeFolder(rawFolder || 'killeon-bags/website-content');

    const result = await uploadToCloudinary(req.file.buffer, folder);

    return res.status(200).json({
      success  : true,
      message  : 'Image uploaded successfully.',
      image    : result,
      url      : result.url,
      publicId : result.publicId,
    });
  } catch (error) {
    console.error('[Upload Controller / Single]', error.message);
    const statusCode = error.statusCode === 400 ? 400 : 502;
    return res.status(statusCode).json({
      success       : false,
      message       : 'Cloudinary media upload failed.',
      error         : error.message,
      providerStatus: error.http_code,
    });
  }
};

// ─── POST /api/upload/multiple ────────────────────────────────────────────────

/**
 * Upload multiple images to Cloudinary.
 *
 * Uses upload.fields() (see uploadRoutes.js) so req.files is an OBJECT of
 * arrays keyed by field name, NOT a flat array.
 *
 * We flatten every array from every field into one list, then upload each.
 * On any failure the entire batch is rolled back (already-uploaded assets
 * are deleted).
 *
 * Request: multipart/form-data
 *   - fields : images (up to 10), variantImages (up to 30)
 *   - body   : folder (optional, validated against allowlist)
 *
 * Response: { success, message, images: [{ url, publicId, ... }], count }
 */
const uploadMultipleImages = async (req, res) => {
  const uploadedPublicIds = [];

  try {
    // ── Collect files from all fields ─────────────────────────────────────
    // req.files is { images: [...], variantImages: [...] } when using upload.fields()
    // req.files is [...]  when using upload.array()
    // Handle both shapes defensively.

    let files = [];

    if (req.files) {
      if (Array.isArray(req.files)) {
        // upload.array() shape
        files = req.files;
      } else if (typeof req.files === 'object') {
        // upload.fields() shape — flatten all field arrays into one list
        files = Object.values(req.files).flat();
      }
    }

    // Also pick up a single file from upload.single() if someone calls wrong endpoint
    if (req.file && files.length === 0) {
      files = [req.file];
    }

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one image file.',
      });
    }

    // ── Determine target folder ───────────────────────────────────────────
    const rawFolder = req.body?.folder || req.query?.folder || '';
    const folder = sanitizeFolder(rawFolder || 'killeon-bags/products');

    // ── Upload each file sequentially to track public IDs for rollback ────
    const uploadedImages = [];

    for (const file of files) {
      const result = await uploadToCloudinary(file.buffer, folder);
      uploadedPublicIds.push(result.publicId);
      uploadedImages.push({
        url      : result.url,
        publicId : result.publicId,
        format   : result.format,
        bytes    : result.bytes,
        width    : result.width,
        height   : result.height,
      });
    }

    return res.status(200).json({
      success: true,
      message: `${uploadedImages.length} image(s) uploaded successfully.`,
      count  : uploadedImages.length,
      images : uploadedImages,
    });
  } catch (error) {
    console.error('[Upload Controller / Multiple]', error.message);

    // Roll back all successfully uploaded assets from this failed batch
    if (uploadedPublicIds.length > 0) {
      await Promise.allSettled(
        uploadedPublicIds.map((pid) => deleteFromCloudinary(pid))
      );
    }

    const statusCode = error.statusCode === 400 ? 400 : 502;
    return res.status(statusCode).json({
      success       : false,
      message       : 'Cloudinary media batch upload failed.',
      error         : error.message,
      providerStatus: error.http_code,
    });
  }
};

module.exports = {
  uploadSingleImage,
  uploadMultipleImages,
};
