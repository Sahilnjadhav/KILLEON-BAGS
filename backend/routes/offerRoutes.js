const express = require('express');
const router = express.Router();
const {
  getOffers,
  getOfferById,
  createOffer,
  updateOffer,
  deleteOffer,
  claimOffer,
} = require('../controllers/offerController');

// New campaign/QR controller endpoints served from /api/offers as well
const {
  getCampaigns,
  getCampaignById,
  createCampaign,
  updateCampaign,
  setCampaignStatus,
  deleteCampaign,
  getQRImage,
  downloadQR,
  getCampaignAnalytics,
  getAnalyticsSummary,
  getCampaignRedemptions,
} = require('../controllers/qrOfferController');

const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');

// ── Admin: Campaign management (new QR system) ────────────────────────────────
router.get('/campaigns', protect, requireAdmin, getCampaigns);
router.post('/campaigns', protect, requireAdmin, uploadSingle, createCampaign);

// Analytics summary (must be before /:id)
router.get('/analytics/summary', protect, requireAdmin, getAnalyticsSummary);

// ── Public: existing offer listing & detail ───────────────────────────────────
router.get('/', optionalAuth, getOffers);
router.get('/:id', optionalAuth, getOfferById);
router.post('/:id/claim', claimOffer);

// ── Admin: QR and analytics for a specific offer ─────────────────────────────
router.get('/:id/qr', protect, requireAdmin, getQRImage);
router.get('/:id/download-qr', protect, requireAdmin, downloadQR);
router.get('/:id/analytics', protect, requireAdmin, getCampaignAnalytics);
router.get('/:id/redemptions', protect, requireAdmin, getCampaignRedemptions);
router.patch('/:id/status', protect, requireAdmin, setCampaignStatus);

// ── Admin: existing offer CRUD ────────────────────────────────────────────────
router.post('/', protect, requireAdmin, createOffer);
router.put('/:id', protect, requireAdmin, updateOffer);
router.delete('/:id', protect, requireAdmin, deleteOffer);

module.exports = router;
