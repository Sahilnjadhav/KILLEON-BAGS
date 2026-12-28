/**
 * 404 Route Not Found Handler
 */
const notFound = (req, res, next) => {
  const error = new Error(`Resource not found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Central Error Handling Middleware
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 ? (err.statusCode || 500) : res.statusCode;
  let message = err.message || 'Internal Server Error';
  let errors = null;

  // Handle Mongoose Bad ObjectId (CastError)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = `Invalid resource identifier format: '${err.value}'`;
  }

  // Handle Mongoose Validation Errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((val) => val.message);
  }

  // Handle Mongoose Duplicate Key Error (Code 11000)
  if (err.code === 11000) {
    statusCode = 400;
    const duplicatedField = Object.keys(err.keyValue || {})[0] || 'field';
    const duplicatedValue = err.keyValue ? err.keyValue[duplicatedField] : '';
    message = `Duplicate value error: A record with ${duplicatedField} '${duplicatedValue}' already exists.`;
  }

  // Handle Multer errors separately (Strict status mapping: 413 for size limit, 400 for unexpected fields/limits)
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      message = `Image upload rejected: File exceeds the maximum 5MB size limit.${err.field ? ` Field: '${err.field}'.` : ''}`;
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      statusCode = 400;
      message = `Unexpected file field '${err.field || 'unknown'}'. Allowed file fields are 'images' and 'variantImages'.`;
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      statusCode = 400;
      message = `Image upload rejected: Too many files uploaded.${err.field ? ` Field: '${err.field}'.` : ''}`;
    } else {
      statusCode = 400;
      message = `Image upload rejected (${err.code}): ${err.message}${err.field ? ` Field: '${err.field}'.` : ''}`;
    }
  }

  // Handle MIME type validation error from Multer fileFilter
  if (err.message && err.message.includes('Only JPEG, JPG, PNG and WEBP images are allowed')) {
    statusCode = 400;
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired. Please log in again.';
  }

  // Handle Upstream Cloudinary Provider Errors (distinguish from 401/403 Admin API authorization)
  if (err.isCloudinary || (err.http_code && statusCode !== 401 && statusCode !== 403)) {
    statusCode = 502;
    // Upstream messages can echo credentials/config; only expose detail in development.
    message = process.env.NODE_ENV === 'development'
      ? `Cloudinary media service error: ${err.message || 'Upstream upload failed'}`
      : 'Media service error: upstream upload failed.';
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    providerStatus: err.isCloudinary ? err.http_code : undefined,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
};

module.exports = { notFound, errorHandler };
