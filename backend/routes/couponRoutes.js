const express = require('express');
const router = express.Router();

// Admin-managed coupon CRUD + campaign management + customer status
const {
  getCoupons,
  getCouponStatus,
  validateCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getCouponRedemptions,
  getCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
} = require('../controllers/couponController');

// QR-issued coupon operations
const {
  claimCoupon,
  validateCouponAtCheckout,
  applyCoupon,
  redeemCoupon,
  getMyCoupons,
} = require('../controllers/issuedCouponController');

const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

// ── Customer / Public ─────────────────────────────────────────────────────────
router.get('/my-coupons', optionalAuth, getMyCoupons);
router.post('/claim', optionalAuth, claimCoupon);
// Unified validate — QR flow falls back to admin coupon validation
router.post('/validate', optionalAuth, validateCouponAtCheckout);
router.post('/apply', optionalAuth, applyCoupon);
router.post('/redeem', optionalAuth, redeemCoupon);

// ── Customer status check (all 7 states) ─────────────────────────────────────
router.get('/status/:code', optionalAuth, getCouponStatus);

// ── Admin: Campaign management ────────────────────────────────────────────────
// MUST be before /:id routes to avoid route conflict
router.get('/campaigns', protect, requireAdmin, getCampaigns);
router.post('/campaigns', protect, requireAdmin, createCampaign);
router.put('/campaigns/:id', protect, requireAdmin, updateCampaign);
router.delete('/campaigns/:id', protect, requireAdmin, deleteCampaign);

// ── Public: coupon listing (enriched with customerStatus when identified) ─────
router.get('/', optionalAuth, getCoupons);

// ── Admin: coupon CRUD & redemption history ───────────────────────────────────
router.get('/:id/redemptions', protect, requireAdmin, getCouponRedemptions);
router.post('/', protect, requireAdmin, createCoupon);
router.put('/:id', protect, requireAdmin, updateCoupon);
router.delete('/:id', protect, requireAdmin, deleteCoupon);

module.exports = router;
