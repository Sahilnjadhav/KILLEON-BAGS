/**
 * CouponCampaign Model — KILLEON BAGS
 *
 * Groups multiple admin-managed Coupon codes into a named campaign.
 * When restrictOnePerCustomer is true, a customer who successfully
 * redeems ANY coupon in this campaign cannot redeem ANY other coupon
 * from the same campaign.
 *
 * Example:
 *   Campaign: "New Customer Offer"
 *   Coupons:  WELCOME10, WELCOME20, WELCOME25
 *   restrictOnePerCustomer: true
 *
 *   → Customer A redeems WELCOME10
 *   → Customer A is blocked from WELCOME20 and WELCOME25
 *   → Customer B is unaffected
 *
 * If restrictOnePerCustomer is false the campaign is purely organisational
 * (grouping/display purposes only) with no cross-coupon restriction.
 */
const mongoose = require('mongoose');

const CouponCampaignSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Campaign name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    // Array of Coupon ObjectIds that belong to this campaign
    couponIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Coupon' }],
      default: [],
    },
    // When true: redeeming any coupon in this campaign blocks all others for that customer
    restrictOnePerCustomer: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

// Index for fast lookups by couponId membership
CouponCampaignSchema.index({ couponIds: 1 });

module.exports = mongoose.model('CouponCampaign', CouponCampaignSchema);
