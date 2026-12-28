/**
 * QR Offer Routes — KILLEON BAGS
 *
 * Campaign management (admin) + QR scan/claim (public) + analytics (admin)
 */
const express = require('express');
const router = express.Router();

const {
  createCampaign,
  updateCampaign,
  setCampaignStatus,
  deleteCampaign,
  getCampaigns,
  getCampaignById,
  handleQRScan,
  getQRImage,
  downloadQR,
  getCampaignAnalytics,
  getAnalyticsSummary,
  getCampaignRedemptions,
} = require('../controllers/qrOfferController');

const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');

// ── Admin: Campaign management ────────────────────────────────────────────────
router.get('/campaign', protect, requireAdmin, getCampaigns);
router.post('/campaign', protect, requireAdmin, uploadSingle, createCampaign);
router.get('/campaign/:id', protect, requireAdmin, getCampaignById);
router.put('/campaign/:id', protect, requireAdmin, uploadSingle, updateCampaign);
router.patch('/campaign/:id/status', protect, requireAdmin, setCampaignStatus);
router.delete('/campaign/:id', protect, requireAdmin, deleteCampaign);

// ── Admin: QR image endpoints ─────────────────────────────────────────────────
router.get('/campaign/:id/qr', protect, requireAdmin, getQRImage);
router.get('/campaign/:id/download-qr', protect, requireAdmin, downloadQR);

// ── Admin: Analytics ──────────────────────────────────────────────────────────
router.get('/analytics/summary', protect, requireAdmin, getAnalyticsSummary);
router.get('/campaign/:id/analytics', protect, requireAdmin, getCampaignAnalytics);
router.get('/campaign/:id/redemptions', protect, requireAdmin, getCampaignRedemptions);

// ── Public: QR scan token handler ─────────────────────────────────────────────
// Called when customer navigates to /offer/claim/:token from their QR scan
router.get('/claim/:token', optionalAuth, handleQRScan);

module.exports = router;
