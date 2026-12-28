/**
 * Cloudinary Helpers – KILLEON BAGS
 *
 * Convenience wrappers re-exported from uploadMiddleware so controllers
 * have a single, clean import path for all Cloudinary operations.
 *
 * Usage:
 *   const { uploadToCloudinary, deleteFromCloudinary } =
 *     require('../utils/cloudinaryHelpers');
 *
 * This file must NEVER be imported by any frontend application.
 */

const {
  uploadToCloudinary,
  deleteFromCloudinary,
  sanitizeFolder,
  ALLOWED_FOLDERS,
} = require('../middleware/uploadMiddleware');

/**
 * Upload multiple buffers to the same Cloudinary folder.
 * Returns an array of upload results in the same order as the input.
 * Rolls back all uploaded assets if any single upload fails.
 *
 * @param {Buffer[]} buffers
 * @param {string}   folder
 * @returns {Promise<{ url, publicId }[]>}
 */
const uploadManyToCloudinary = async (buffers, folder) => {
  const results = [];
  const uploadedIds = [];

  try {
    for (const buffer of buffers) {
      const r = await uploadToCloudinary(buffer, folder);
      uploadedIds.push(r.publicId);
      results.push(r);
    }
    return results;
  } catch (err) {
    // Rollback anything that did upload before the failure
    if (uploadedIds.length > 0) {
      await Promise.allSettled(uploadedIds.map((id) => deleteFromCloudinary(id)));
    }
    throw err;
  }
};

/**
 * Safely delete many Cloudinary assets, logging each failure without throwing.
 *
 * @param {string[]} publicIds
 * @returns {Promise<void>}
 */
const deleteManyFromCloudinary = async (publicIds) => {
  if (!Array.isArray(publicIds) || publicIds.length === 0) return;
  const unique = [...new Set(publicIds.filter(Boolean))];
  if (unique.length === 0) return;

  const results = await Promise.allSettled(unique.map((id) => deleteFromCloudinary(id)));
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.error(`[Cloudinary Bulk Delete] Failed for public_id '${unique[i]}':`, r.reason?.message);
    }
  });
};

/**
 * Extract all Cloudinary public IDs stored in a product document.
 * Collects from product.images[] and from each variant's images[].
 *
 * @param {object} product - Mongoose Product document or plain object
 * @returns {string[]} deduplicated public IDs
 */
const collectProductPublicIds = (product) => {
  const ids = new Set();

  if (Array.isArray(product.images)) {
    for (const img of product.images) {
      if (img && typeof img === 'object' && img.publicId) ids.add(img.publicId);
    }
  }

  if (Array.isArray(product.variants)) {
    for (const v of product.variants) {
      if (v.imagePublicId) ids.add(v.imagePublicId);
      if (Array.isArray(v.images)) {
        for (const img of v.images) {
          if (img && typeof img === 'object' && img.publicId) ids.add(img.publicId);
        }
      }
    }
  }

  return Array.from(ids);
};

module.exports = {
  uploadToCloudinary,
  deleteFromCloudinary,
  uploadManyToCloudinary,
  deleteManyFromCloudinary,
  collectProductPublicIds,
  sanitizeFolder,
  ALLOWED_FOLDERS,
};
