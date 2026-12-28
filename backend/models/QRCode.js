/**
 * QRCode Model — KILLEON BAGS
 *
 * Stores one persistent QR token per offer campaign.
 * The raw token is never stored — only its SHA-256 hash.
 * QR URLs encode only the token, never offer details or discount amounts.
 *
 * Deactivating/reactivating a campaign does NOT require a new QR code.
 */
const mongoose = require('mongoose');
const crypto = require('crypto');

const QRCodeSchema = new mongoose.Schema(
  {
    offerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      required: [true, 'offerId is required'],
      index: true,
      unique: true, // One QR per campaign
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    // The full claim URL encoded into the QR image
    claimUrl: {
      type: String,
      required: true,
    },
    totalScans: {
      type: Number,
      default: 0,
    },
    uniqueScans: {
      type: Number,
      default: 0,
    },
    // Revoked = QR is permanently invalidated (different from campaign deactivation)
    status: {
      type: String,
      enum: ['active', 'revoked'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

/**
 * Static: generate a cryptographically secure random token and return
 * both the raw token (to encode in QR) and its SHA-256 hash (to store).
 */
QRCodeSchema.statics.generateToken = function () {
  const rawToken = crypto.randomBytes(32).toString('hex'); // 64-char hex
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, tokenHash };
};

/**
 * Static: hash an incoming token for database lookup.
 */
QRCodeSchema.statics.hashToken = function (rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
};

module.exports = mongoose.model('QRCode', QRCodeSchema);
