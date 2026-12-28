/**
 * OfferAnalytics Model — KILLEON BAGS
 *
 * Append-only event log for QR offer campaigns.
 * Each document = one event. Analytics are computed via aggregation.
 *
 * Event Types:
 *   QR_SCAN       → Someone physically/digitally scanned the QR code
 *   OFFER_VIEW    → The offer landing page was displayed to the user
 *   COUPON_CLAIM  → User pressed "Get My Coupon" and received a code
 *   COUPON_COPY   → User copied the coupon code
 *   COUPON_APPLY  → Coupon was added at checkout cart
 *   COUPON_REDEEM → Coupon was successfully used in a paid, completed order
 */
const mongoose = require('mongoose');

const OfferAnalyticsSchema = new mongoose.Schema(
  {
    offerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      enum: [
        'QR_SCAN',
        'OFFER_VIEW',
        'COUPON_CLAIM',
        'COUPON_COPY',
        'COUPON_APPLY',
        'COUPON_REDEEM',
      ],
      required: true,
      index: true,
    },
    // Authenticated customer — null for guests
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    // Guest session identifier
    guestSessionId: {
      type: String,
      default: null,
      index: true,
    },
    // IssuedCoupon id for COUPON_CLAIM / COUPON_APPLY / COUPON_REDEEM events
    issuedCouponId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'IssuedCoupon',
      default: null,
    },
    // Order number for COUPON_REDEEM events
    orderId: {
      type: String,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

// TTL-free: keep analytics permanently, use aggregation to query
// Compound index for per-offer event queries
OfferAnalyticsSchema.index({ offerId: 1, eventType: 1, timestamp: -1 });

module.exports = mongoose.model('OfferAnalytics', OfferAnalyticsSchema);
