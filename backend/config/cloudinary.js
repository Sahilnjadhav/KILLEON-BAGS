/**
 * Cloudinary Configuration
 * KILLEON BAGS – Single initialization module.
 *
 * Usage: const cloudinary = require('./config/cloudinary')
 *
 * Credentials are loaded exclusively from the backend .env file.
 * They are NEVER exposed to either React frontend application.
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const cloudinary = require('cloudinary').v2;

// Extract and trim to guard against accidental whitespace in .env values
const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const apiKey    = (process.env.CLOUDINARY_API_KEY    || '').trim();
const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

// Validate all three are present before initializing
const missing = [];
if (!cloudName) missing.push('CLOUDINARY_CLOUD_NAME');
if (!apiKey)    missing.push('CLOUDINARY_API_KEY');
if (!apiSecret) missing.push('CLOUDINARY_API_SECRET');

if (missing.length > 0) {
  console.error(
    `[Cloudinary Config] FATAL – Missing required variable(s): ${missing.join(', ')}. ` +
    `Add them to backend/.env before uploading images.`
  );
}

// Single initialization — required only once per process lifetime
cloudinary.config({
  cloud_name : cloudName,
  api_key    : apiKey,
  api_secret : apiSecret,
  secure     : true,
});

// Safe startup log — never prints the secret
if (cloudName && apiKey && apiSecret) {
  const maskedKey = `***${apiKey.slice(-4)}`;
  console.log(
    `[Cloudinary] Initialized — cloud: '${cloudName}', key: '${maskedKey}', secret: [CONFIGURED]`
  );
} else {
  console.warn('[Cloudinary] WARNING – Cloudinary is not fully configured.');
}

module.exports = cloudinary;
