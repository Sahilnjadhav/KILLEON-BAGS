/**
 * IssuedCoupon Model — KILLEON BAGS
 *
 * Tracks individual coupon codes issued to customers or guests
 * through the QR offer claim flow.
 *
 * Distinct from the admin-managed Coupon model (which is for
 * promotional codes created manually). IssuedCoupons are
 * generated programmatically when a user scans a QR and claims.
 *
 * Statuses:
 *   CLAIMED   → issued but not yet used at checkout
 *   APPLIED   → added to a cart/session but not yet paid
 *   REDEEMED  → used in a confirmed, paid order
 *   EXPIRED   → couponCode past its expiry
 *   CANCELLED → revoked by admin or order cancelled before redemption
 */
const mongoose = require('mongoose');

const IssuedCouponSchema = new mongoose.Schema(
  {
    // The campaign this coupon belongs to
    offerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      required: true,
      index: true,
    },
    // Authenticated customer (null for guests)
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    // Stable guest identifier from x-guest-id header / localStorage
    guestSessionId: {
      type: String,
      default: null,
      index: true,
    },
    // The actual coupon code shown to the user
    couponCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
      // NOTE: NOT unique — SHARED campaigns give the same code to multiple users
    },
    discountType: {
      type: String,
      enum: ['PERCENTAGE', 'FIXED', 'FREE_SHIPPING'],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },
    minOrderValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxDiscount: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['CLAIMED', 'APPLIED', 'REDEEMED', 'EXPIRED', 'CANCELLED'],
      default: 'CLAIMED',
      index: true,
    },
    claimedAt: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    redeemedAt: {
      type: Date,
      default: null,
    },
    // Filled once successfully used in an order
    orderId: {
      type: String,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

// Compound index: prevent one customer claiming the same offer twice
IssuedCouponSchema.index({ offerId: 1, customerId: 1 }, {
  unique: true,
  partialFilterExpression: { customerId: { $exists: true, $type: 'objectId' } },
  name: 'unique_offer_per_customer',
});

// Compound index: prevent one guest claiming the same offer twice
IssuedCouponSchema.index({ offerId: 1, guestSessionId: 1 }, {
  unique: true,
  partialFilterExpression: { guestSessionId: { $exists: true, $type: 'string' } },
  name: 'unique_offer_per_guest',
});

module.exports = mongoose.model('IssuedCoupon', IssuedCouponSchema);
