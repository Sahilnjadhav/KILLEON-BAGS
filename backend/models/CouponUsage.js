/**
 * CouponUsage Model — KILLEON BAGS
 *
 * Tracks per-customer usage of admin-managed Coupon codes.
 * One document per (customerId OR guestSessionId) + couponCode combination.
 *
 * This is separate from IssuedCoupon which tracks QR-flow issued coupons.
 * CouponUsage handles the classic coupon codes created in the admin panel.
 *
 * Statuses:
 *   APPLIED   → Customer used the code in an order (regardless of payment method).
 *               Incremented on each successful order placement.
 *   CANCELLED → Most recent order using this coupon was cancelled.
 *
 * usedCount tracks total successful redemptions for this customer.
 * Each entry in usageHistory records one order.
 */
const mongoose = require('mongoose');

const UsageHistoryEntrySchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true },
    orderNumber: { type: String, default: '' },
    usedAt: { type: Date, default: Date.now },
    discountAmount: { type: Number, default: 0 },
    cancelled: { type: Boolean, default: false },
  },
  { _id: false }
);

const CouponUsageSchema = new mongoose.Schema(
  {
    // The coupon code (uppercase, matches Coupon.code)
    couponCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    // Reference to the Coupon document
    couponId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coupon',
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
    // Guest session identifier — null for logged-in users
    guestSessionId: {
      type: String,
      default: null,
      index: true,
    },
    // How many times this customer has successfully redeemed this coupon
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    // History of orders that used this coupon
    usageHistory: {
      type: [UsageHistoryEntrySchema],
      default: [],
    },
    // Current status for this customer
    status: {
      type: String,
      enum: ['ACTIVE', 'LIMIT_REACHED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  { timestamps: true }
);

// ── Indexes ───────────────────────────────────────────────────────────────────

// One usage-tracking doc per authenticated customer per coupon
CouponUsageSchema.index(
  { couponCode: 1, customerId: 1 },
  {
    unique: true,
    partialFilterExpression: { customerId: { $exists: true, $type: 'objectId' } },
    name: 'unique_customer_coupon_usage',
  }
);

// One usage-tracking doc per guest per coupon
CouponUsageSchema.index(
  { couponCode: 1, guestSessionId: 1 },
  {
    unique: true,
    partialFilterExpression: { guestSessionId: { $exists: true, $type: 'string' } },
    name: 'unique_guest_coupon_usage',
  }
);

module.exports = mongoose.model('CouponUsage', CouponUsageSchema);
