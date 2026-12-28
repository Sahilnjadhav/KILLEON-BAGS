/**
 * Upload Middleware – KILLEON BAGS
 *
 * Responsibilities:
 *  - Multer memoryStorage (no permanent disk files)
 *  - MIME type validation (JPEG / JPG / PNG / WEBP only)
 *  - 5 MB per-file limit, 40 total files per request cap
 *  - Pre-defined field configurations for every upload route
 *  - Cloudinary upload helper (buffer → stream → secure_url)
 *  - Cloudinary delete helper (public_id → destroy)
 *  - Folder allowlist to block arbitrary folder injection
 */

const multer = require('multer');
const cloudinary = require('../config/cloudinary');

// ─── Multer base configuration ────────────────────────────────────────────────

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.mimetype)) {
    const err = new Error('Only JPEG, JPG, PNG and WEBP images are allowed.');
    err.statusCode = 400;
    return cb(err);
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per file
    files: 40,                  // maximum files in one multipart request
  },
});

// ─── Folder allowlist ─────────────────────────────────────────────────────────
// Only these Cloudinary folders may be used by callers. Any other value is
// silently replaced with the safe default to prevent arbitrary folder injection.

const ALLOWED_FOLDERS = new Set([
  'killeon-bags/products',
  'killeon-bags/categories',
  'killeon-bags/subcategories',
  'killeon-bags/stores',
  'killeon-bags/website-content',
  'killeon-bags/branding',
  'killeon-bags/test',
]);

const DEFAULT_FOLDER = 'killeon-bags/products';

/**
 * Validate and sanitize a Cloudinary folder path.
 * Returns the original value if it is on the allowlist, otherwise the default.
 */
const sanitizeFolder = (folder) => {
  if (!folder || typeof folder !== 'string') return DEFAULT_FOLDER;
  const trimmed = folder.trim();
  return ALLOWED_FOLDERS.has(trimmed) ? trimmed : DEFAULT_FOLDER;
};

// ─── Dev diagnostic logger ────────────────────────────────────────────────────

const logUploadDiagnostics = (req, res, next) => {
  if (process.env.NODE_ENV === 'production') return next();

  const fileSummary = [];

  if (req.file) {
    fileSummary.push({
      field: req.file.fieldname,
      name: req.file.originalname,
      mime: req.file.mimetype,
      size: `${(req.file.size / 1024).toFixed(2)} KB`,
    });
  }

  if (req.files) {
    if (Array.isArray(req.files)) {
      req.files.forEach((f) =>
        fileSummary.push({
          field: f.fieldname,
          name: f.originalname,
          mime: f.mimetype,
          size: `${(f.size / 1024).toFixed(2)} KB`,
        })
      );
    } else if (typeof req.files === 'object') {
      Object.entries(req.files).forEach(([fieldName, fileList]) => {
        if (Array.isArray(fileList)) {
          fileList.forEach((f) =>
            fileSummary.push({
              field: fieldName,
              name: f.originalname,
              mime: f.mimetype,
              size: `${(f.size / 1024).toFixed(2)} KB`,
            })
          );
        }
      });
    }
  }

  if (fileSummary.length > 0) {
    console.log(
      `[Multer Diagnostic] Processed ${fileSummary.length} binary file(s):`,
      fileSummary
    );
  }

  next();
};

// ─── Named Multer field configurations ───────────────────────────────────────

/** Single image upload — field: image */
const uploadSingleMulter = upload.single('image');

/** Flat array of images — field: images (up to 10) */
const uploadMultipleMulter = upload.array('images', 10);

/** Product create/update — fields: images + variantImages */
const uploadProductImagesMulter = upload.fields([
  { name: 'images',        maxCount: 10 },
  { name: 'variantImages', maxCount: 30 },
]);

/** Store create/update — fields: mainImage + galleryImages */
const uploadStoreImagesMulter = upload.fields([
  { name: 'mainImage',    maxCount: 1  },
  { name: 'galleryImages', maxCount: 10 },
]);

/** CMS content media — field: mediaFiles */
const uploadContentMediaMulter = upload.fields([
  { name: 'mediaFiles', maxCount: 10 },
]);

// ─── Wrapped middleware (adds diagnostics + unified error forwarding) ─────────

const uploadSingle = (req, res, next) => {
  uploadSingleMulter(req, res, (err) => {
    if (err) return next(err);
    logUploadDiagnostics(req, res, next);
  });
};

const uploadMultiple = (req, res, next) => {
  uploadMultipleMulter(req, res, (err) => {
    if (err) return next(err);
    logUploadDiagnostics(req, res, next);
  });
};

const uploadProductImages = (req, res, next) => {
  uploadProductImagesMulter(req, res, (err) => {
    if (err) return next(err);
    logUploadDiagnostics(req, res, next);
  });
};

const uploadStoreImages = (req, res, next) => {
  uploadStoreImagesMulter(req, res, (err) => {
    if (err) return next(err);
    logUploadDiagnostics(req, res, next);
  });
};

const uploadContentMedia = (req, res, next) => {
  uploadContentMediaMulter(req, res, (err) => {
    if (err) return next(err);
    logUploadDiagnostics(req, res, next);
  });
};

// ─── Cloudinary upload (buffer → upload_stream) ───────────────────────────────

/**
 * Upload a single Buffer to Cloudinary.
 *
 * @param {Buffer} buffer   - File data from multer memoryStorage
 * @param {string} folder   - Target Cloudinary folder (validated against allowlist)
 * @returns {Promise<{ url, secure_url, publicId, public_id, format, bytes, width, height, createdAt }>}
 */
const uploadToCloudinary = (buffer, folder = DEFAULT_FOLDER) => {
  return new Promise((resolve, reject) => {
    // Guard: reject empty / non-Buffer input immediately
    if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) {
      const err = new Error('Cannot upload empty or invalid binary buffer to Cloudinary.');
      err.statusCode = 400;
      return reject(err);
    }

    const targetFolder = sanitizeFolder(folder);

    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type   : 'image',
        folder          : targetFolder,
        unique_filename : true,
        overwrite       : false,
      },
      (error, result) => {
        if (error) {
          console.error('[Cloudinary Provider Error]', {
            message  : error.message,
            http_code: error.http_code || 502,
            name     : error.name,
            folder   : targetFolder,
          });

          const enhanced = new Error(
            error.message || 'Upstream Cloudinary image upload rejected.'
          );
          enhanced.isCloudinary     = true;
          enhanced.http_code        = error.http_code || 502;
          enhanced.statusCode       = 502;
          enhanced.providerDetails  = {
            message  : error.message,
            http_code: error.http_code,
            folder   : targetFolder,
          };
          return reject(enhanced);
        }

        if (!result || !result.secure_url) {
          const malformed = new Error('Cloudinary response missing secure_url.');
          malformed.isCloudinary = true;
          malformed.statusCode   = 502;
          return reject(malformed);
        }

        resolve({
          url       : result.secure_url,
          secure_url: result.secure_url,
          publicId  : result.public_id,
          public_id : result.public_id,
          format    : result.format,
          bytes     : result.bytes,
          width     : result.width,
          height    : result.height,
          createdAt : result.created_at,
        });
      }
    );

    stream.on('error', (streamErr) => {
      console.error('[Cloudinary Stream Error]', streamErr.message);
      const err = new Error(
        `Cloudinary upload stream pipe failed: ${streamErr.message}`
      );
      err.isCloudinary = true;
      err.statusCode   = 502;
      reject(err);
    });

    stream.end(buffer);
  });
};

// ─── Cloudinary delete ────────────────────────────────────────────────────────

/**
 * Delete an image from Cloudinary by public_id.
 * Failures are logged but do not throw, so callers can continue safely.
 *
 * @param {string} publicId
 * @returns {Promise<object|null>}
 */
const deleteFromCloudinary = async (publicId) => {
  if (!publicId || typeof publicId !== 'string' || !publicId.trim()) {
    return null;
  }

  try {
    const result = await cloudinary.uploader.destroy(publicId.trim(), {
      resource_type: 'image',
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      console.warn('[Cloudinary Delete] Unexpected result for public_id:', publicId, result);
    }
    return result;
  } catch (error) {
    // Log for retry; never corrupt product data over a cleanup failure
    console.error('[Cloudinary Delete Error]', {
      publicId,
      message  : error?.message,
      http_code: error?.http_code,
    });
    return null;
  }
};

// ─── Exports ──────────────────────────────────────────────────────────────────

module.exports = {
  // Multer middleware
  uploadSingle,
  uploadMultiple,
  uploadProductImages,
  uploadStoreImages,
  uploadContentMedia,
  // Cloudinary utilities
  uploadToCloudinary,
  deleteFromCloudinary,
  // Folder utility (used by controllers)
  sanitizeFolder,
  ALLOWED_FOLDERS,
};
