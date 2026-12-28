/**
 * QR Offer Controller — KILLEON BAGS
 *
 * Handles:
 *   - Campaign CRUD with automatic QR generation
 *   - QR token claim flow
 *   - QR image PNG serving + download
 *   - Analytics events
 */

const crypto = require('crypto');
const QRCodeLib = require('qrcode');
const Offer = require('../models/Offer');
const QRCode = require('../models/QRCode');
const IssuedCoupon = require('../models/IssuedCoupon');
const OfferAnalytics = require('../models/OfferAnalytics');
const { uploadToCloudinary } = require('../middleware/uploadMiddleware');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Determine the base URL for QR claim links from env.
 */
const getBaseUrl = () => {
  return process.env.CLIENT_URL || 'http://localhost:5173';
};

/**
 * Generate a unique 10-character uppercase coupon code for UNIQUE distribution.
 * Format: KILL + 6 random alphanumeric chars
 */
const generateUniqueCouponCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous chars
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `KILL${suffix}`;
};

/**
 * Map Offer type/discountType to canonical IssuedCoupon discountType.
 */
const resolveDiscountType = (offer) => {
  const t = (offer.discountType || offer.type || 'PERCENTAGE').toUpperCase();
  if (t === 'PERCENT' || t === 'PERCENTAGE') return 'PERCENTAGE';
  if (t === 'FLAT' || t === 'FIXED') return 'FIXED';
  return 'FREE_SHIPPING';
};

/**
 * Resolve numeric discount value from offer (new field or legacy).
 */
const resolveDiscountValue = (offer) => {
  return Number(offer.discountValue || offer.value || 0);
};

/**
 * Check if a campaign is currently active/valid.
 * Returns { valid, reason }.
 */
const validateCampaignActive = (offer) => {
  const now = new Date();

  const status = (offer.campaignStatus || offer.status || '').toUpperCase();
  if (status === 'INACTIVE' || status === 'inactive') {
    return { valid: false, reason: 'This offer campaign is currently inactive.' };
  }
  if (status === 'EXPIRED' || status === 'expired') {
    return { valid: false, reason: 'This offer campaign has expired.' };
  }

  const startDate = offer.startDate || offer.validFrom;
  if (startDate && new Date(startDate) > now) {
    return { valid: false, reason: 'This campaign has not started yet.' };
  }

  const expiry = offer.expiryDate || offer.validUntil;
  if (expiry && new Date(expiry) < now) {
    return { valid: false, reason: 'This offer campaign has expired.' };
  }

  const limit = offer.totalCouponLimit || offer.usageLimit || 0;
  const issued = offer.issuedCount || offer.claimsCount || 0;
  if (limit > 0 && issued >= limit) {
    return { valid: false, reason: 'All coupons for this campaign have been claimed.' };
  }

  return { valid: true, reason: null };
};

/**
 * Fire an analytics event (non-blocking, errors swallowed).
 */
const trackEvent = async (eventType, offerId, customerId, guestSessionId, extraFields = {}) => {
  try {
    await OfferAnalytics.create({
      offerId,
      eventType,
      customerId: customerId || null,
      guestSessionId: guestSessionId || null,
      timestamp: new Date(),
      ...extraFields,
    });
  } catch {
    // Analytics must never break the main flow
  }
};

// ─── QR Generation ────────────────────────────────────────────────────────────

/**
 * Generate QR PNG buffer for a given URL at high resolution.
 */
const generateQRBuffer = (url) => {
  return QRCodeLib.toBuffer(url, {
    errorCorrectionLevel: 'H',
    type: 'png',
    width: 600,
    margin: 3,
    color: { dark: '#241710', light: '#FFFFFF' },
  });
};

// ─── Campaign Management (Admin) ──────────────────────────────────────────────

/**
 * @desc    Create a new QR offer campaign + auto-generate QR token
 * @route   POST /api/offers/campaign
 * @access  Private/Admin
 */
const createCampaign = async (req, res, next) => {
  try {
    const {
      campaignName,
      title,
      description,
      discountType = 'PERCENTAGE',
      discountValue,
      minOrderValue = 0,
      maxDiscount,
      totalCouponLimit = 500,
      perCustomerLimit = 1,
      couponDistributionType = 'UNIQUE',
      sharedCouponCode,
      startDate,
      expiryDate,
      termsAndConditions = [],
      eligibleCategories = [],
      status = 'ACTIVE',
    } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Campaign title is required.' });
    }
    if (discountValue == null || isNaN(Number(discountValue))) {
      return res.status(400).json({ success: false, message: 'discountValue is required.' });
    }
    if (!expiryDate) {
      return res.status(400).json({ success: false, message: 'expiryDate is required.' });
    }

    // For SHARED distribution, sharedCouponCode is required
    let resolvedSharedCode = null;
    if (couponDistributionType === 'SHARED') {
      if (!sharedCouponCode || !sharedCouponCode.trim()) {
        return res.status(400).json({
          success: false,
          message: 'sharedCouponCode is required for SHARED distribution type.',
        });
      }
      resolvedSharedCode = sharedCouponCode.trim().toUpperCase();
    }

    // Handle optional banner image upload
    let bannerImage = req.body.bannerImage || '';
    if (req.file) {
      const uploadResult = await uploadToCloudinary(req.file.buffer, 'killeon-bags/website-content');
      bannerImage = uploadResult.url;
    }

    const campaignStatus = status.toUpperCase();
    const normalizedType = discountType.toUpperCase();

    // Map to legacy type field
    const legacyType =
      normalizedType === 'PERCENTAGE' ? 'percent'
        : normalizedType === 'FIXED' ? 'flat'
          : 'free_shipping';

    const offer = await Offer.create({
      id: `off-${Date.now()}`,
      campaignName: campaignName || title,
      title: title.trim(),
      description: description || '',
      bannerImage,
      discountType: normalizedType,
      discountValue: Number(discountValue),
      type: legacyType,
      value: Number(discountValue),
      minOrderValue: Number(minOrderValue),
      minOrder: Number(minOrderValue),
      maxDiscount: maxDiscount ? Number(maxDiscount) : null,
      totalCouponLimit: Number(totalCouponLimit),
      usageLimit: Number(totalCouponLimit),
      claimLimit: Number(totalCouponLimit),
      perCustomerLimit: Number(perCustomerLimit),
      couponDistributionType,
      sharedCouponCode: resolvedSharedCode,
      startDate: startDate ? new Date(startDate) : new Date(),
      expiryDate: new Date(expiryDate),
      termsAndConditions: Array.isArray(termsAndConditions) ? termsAndConditions : [],
      terms: Array.isArray(termsAndConditions) ? termsAndConditions : [],
      eligibleCategories: Array.isArray(eligibleCategories) ? eligibleCategories : [],
      isQrCard: true,
      status: campaignStatus === 'ACTIVE' ? 'active' : campaignStatus === 'INACTIVE' ? 'inactive' : 'expired',
      campaignStatus,
      issuedCount: 0,
      redeemedCount: 0,
    });

    // Generate and store QR token
    const { rawToken, tokenHash } = QRCode.generateToken();
    const claimUrl = `${getBaseUrl()}/offer/claim/${rawToken}`;

    const qrRecord = await QRCode.create({
      offerId: offer._id,
      tokenHash,
      claimUrl,
    });

    // Generate QR PNG buffer
    const qrBuffer = await generateQRBuffer(claimUrl);
    const qrDataUrl = await QRCodeLib.toDataURL(claimUrl, {
      errorCorrectionLevel: 'H',
      width: 400,
      margin: 3,
      color: { dark: '#241710', light: '#FFFFFF' },
    });

    res.status(201).json({
      success: true,
      message: `Campaign '${offer.title}' created with QR code.`,
      campaign: offer,
      qr: {
        claimUrl,
        qrDataUrl,
        tokenPreview: rawToken.substring(0, 8) + '...',
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a campaign
 * @route   PUT /api/offers/campaign/:id
 * @access  Private/Admin
 */
const updateCampaign = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    const updatable = [
      'campaignName', 'title', 'description', 'bannerImage',
      'discountValue', 'minOrderValue', 'maxDiscount',
      'totalCouponLimit', 'perCustomerLimit', 'sharedCouponCode',
      'startDate', 'expiryDate', 'termsAndConditions', 'eligibleCategories',
    ];

    updatable.forEach((field) => {
      if (req.body[field] !== undefined) offer[field] = req.body[field];
    });

    if (req.body.discountType) {
      offer.discountType = req.body.discountType.toUpperCase();
    }
    if (req.body.couponDistributionType) {
      offer.couponDistributionType = req.body.couponDistributionType;
    }

    const updated = await offer.save();

    res.status(200).json({
      success: true,
      message: 'Campaign updated.',
      campaign: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Set campaign status (ACTIVE/INACTIVE/EXPIRED/SCHEDULED)
 * @route   PATCH /api/offers/campaign/:id/status
 * @access  Private/Admin
 */
const setCampaignStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['ACTIVE', 'INACTIVE', 'EXPIRED', 'SCHEDULED'].includes(status?.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: 'status must be ACTIVE, INACTIVE, EXPIRED, or SCHEDULED.',
      });
    }

    const offer = await _findOffer(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    const upper = status.toUpperCase();
    offer.campaignStatus = upper;
    offer.status = upper === 'ACTIVE' ? 'active' : upper === 'EXPIRED' ? 'expired' : 'inactive';

    await offer.save();

    res.status(200).json({
      success: true,
      message: `Campaign status set to ${upper}.`,
      campaign: { _id: offer._id, campaignStatus: offer.campaignStatus, status: offer.status },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete (archive) a campaign
 * @route   DELETE /api/offers/campaign/:id
 * @access  Private/Admin
 */
const deleteCampaign = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    // Soft delete: mark INACTIVE rather than hard delete to preserve analytics
    offer.campaignStatus = 'INACTIVE';
    offer.status = 'inactive';
    await offer.save();

    res.status(200).json({
      success: true,
      message: `Campaign '${offer.title}' archived (deactivated).`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all campaigns with pagination + filters
 * @route   GET /api/offers/campaign
 * @access  Private/Admin
 */
const getCampaigns = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { isQrCard: true };
    if (req.query.status) {
      const s = req.query.status.toUpperCase();
      query.campaignStatus = s;
    }
    if (req.query.search) {
      const pattern = new RegExp(req.query.search.trim(), 'i');
      query.$or = [{ title: pattern }, { campaignName: pattern }];
    }

    const total = await Offer.countDocuments(query);
    const campaigns = await Offer.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: campaigns.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      campaigns,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single campaign
 * @route   GET /api/offers/campaign/:id
 * @access  Private/Admin
 */
const getCampaignById = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    // Attach QR info
    const qrRecord = await QRCode.findOne({ offerId: offer._id });

    res.status(200).json({
      success: true,
      campaign: offer,
      qr: qrRecord
        ? { claimUrl: qrRecord.claimUrl, totalScans: qrRecord.totalScans, status: qrRecord.status }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

// ─── QR Claim Flow (Public) ───────────────────────────────────────────────────

/**
 * @desc    Handle QR scan — validate token, return offer info for landing page
 * @route   GET /api/offer/claim/:token
 * @access  Public
 */
const handleQRScan = async (req, res, next) => {
  try {
    const { token } = req.params;
    const guestSessionId = req.headers['x-guest-id'] || req.query.guestId || null;
    const customerId = req.user ? req.user._id : null;

    if (!token || token.length < 32) {
      return res.status(400).json({ success: false, message: 'Invalid QR token.' });
    }

    // Hash the incoming token and find the QR record
    const tokenHash = QRCode.hashToken(token);
    const qrRecord = await QRCode.findOne({ tokenHash });

    if (!qrRecord || qrRecord.status === 'revoked') {
      return res.status(404).json({ success: false, message: 'QR code not found or has been revoked.' });
    }

    // Fetch the linked offer
    const offer = await Offer.findById(qrRecord.offerId);
    if (!offer) {
      return res.status(404).json({ success: false, message: 'Offer campaign not found.' });
    }

    // Track scan and view
    await QRCode.findByIdAndUpdate(qrRecord._id, { $inc: { totalScans: 1 } });
    await Offer.findByIdAndUpdate(offer._id, { $inc: { scanCount: 1 } });
    await trackEvent('QR_SCAN', offer._id, customerId, guestSessionId);
    await trackEvent('OFFER_VIEW', offer._id, customerId, guestSessionId);

    // Validate if campaign is claimable
    const { valid, reason } = validateCampaignActive(offer);

    // Check whether this customer/guest already claimed or redeemed this QR offer
    let existingCoupon = null;
    let customerStatus = valid ? 'AVAILABLE' : ((offer.campaignStatus || offer.status || '').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'EXPIRED');
    let alreadyClaimed = false;
    let alreadyUsed = false;

    if (customerId || guestSessionId) {
      const existingQuery = customerId
        ? guestSessionId
          ? { offerId: offer._id, $or: [{ customerId }, { customerId: null, guestSessionId }] }
          : { offerId: offer._id, customerId }
        : { offerId: offer._id, guestSessionId };

      const existing = await IssuedCoupon.findOne(existingQuery).lean();
      if (existing) {
        if (existing.status === 'REDEEMED') {
          alreadyUsed = true;
          alreadyClaimed = true;
          customerStatus = 'ALREADY_USED';
        } else if (existing.status === 'EXPIRED' || new Date(existing.expiryDate) < new Date()) {
          customerStatus = 'EXPIRED';
        } else {
          alreadyClaimed = true;
          customerStatus = 'ALREADY_CLAIMED';
        }
        existingCoupon = {
          couponCode: existing.couponCode,
          discountType: existing.discountType,
          discountValue: existing.discountValue,
          minOrderValue: existing.minOrderValue,
          maxDiscount: existing.maxDiscount,
          expiryDate: existing.expiryDate,
          status: existing.status,
        };
      }
    }

    // Build safe public offer response (no internal ids, no token data)
    const publicOffer = {
      _id: offer._id,
      title: offer.title,
      campaignName: offer.campaignName,
      description: offer.description,
      bannerImage: offer.bannerImage,
      discountType: offer.discountType || (offer.type === 'percent' ? 'PERCENTAGE' : 'FIXED'),
      discountValue: offer.discountValue || offer.value,
      minOrderValue: offer.minOrderValue || offer.minOrder || 0,
      maxDiscount: offer.maxDiscount,
      expiryDate: offer.expiryDate,
      startDate: offer.startDate,
      termsAndConditions: offer.termsAndConditions || offer.terms || [],
      eligibleCategories: offer.eligibleCategories || [],
      couponDistributionType: offer.couponDistributionType || 'UNIQUE',
      campaignStatus: offer.campaignStatus || offer.status,
      isActive: valid,
      inactiveReason: reason,
      remaining: Math.max(0, (offer.totalCouponLimit || offer.usageLimit || 0) - (offer.issuedCount || offer.claimsCount || 0)),
    };

    res.status(200).json({
      success: true,
      message: alreadyUsed
        ? 'You have already used your coupon for this campaign.'
        : alreadyClaimed
          ? 'You have already claimed a coupon for this campaign.'
          : valid
            ? 'Offer found. You can claim your coupon.'
            : reason,
      offer: publicOffer,
      canClaim: valid && !alreadyUsed,
      customerStatus,
      alreadyClaimed,
      alreadyUsed,
      existingCoupon,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get QR image as inline PNG for display
 * @route   GET /api/offers/:id/qr
 * @access  Private/Admin
 */
const getQRImage = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    const qrRecord = await QRCode.findOne({ offerId: offer._id });
    if (!qrRecord) return res.status(404).json({ success: false, message: 'QR code not generated yet.' });

    const buffer = await generateQRBuffer(qrRecord.claimUrl);

    res.set({
      'Content-Type': 'image/png',
      'Content-Length': buffer.length,
      'Cache-Control': 'public, max-age=3600',
    });
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Download QR as high-res PNG
 * @route   GET /api/offers/:id/download-qr
 * @access  Private/Admin
 */
const downloadQR = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    const qrRecord = await QRCode.findOne({ offerId: offer._id });
    if (!qrRecord) return res.status(404).json({ success: false, message: 'QR code not generated yet.' });

    const buffer = await generateQRBuffer(qrRecord.claimUrl);
    const filename = `killeon-qr-${(offer.campaignName || offer.title).replace(/\s+/g, '-').toLowerCase()}.png`;

    res.set({
      'Content-Type': 'image/png',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};

// ─── Analytics ────────────────────────────────────────────────────────────────

/**
 * @desc    Get detailed analytics for one campaign
 * @route   GET /api/offers/:id/analytics
 * @access  Private/Admin
 */
const getCampaignAnalytics = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    const { from, to } = req.query;
    const dateFilter = {};
    if (from) dateFilter.$gte = new Date(from);
    if (to) dateFilter.$lte = new Date(to);

    const matchStage = { offerId: offer._id };
    if (from || to) matchStage.timestamp = dateFilter;

    // Event counts via aggregation
    const eventCounts = await OfferAnalytics.aggregate([
      { $match: matchStage },
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
    ]);

    const counts = {};
    eventCounts.forEach((e) => { counts[e._id] = e.count; });

    const qrRecord = await QRCode.findOne({ offerId: offer._id });
    const totalIssued = offer.issuedCount || offer.claimsCount || 0;
    const totalLimit = offer.totalCouponLimit || offer.usageLimit || 0;
    const totalRedeemed = offer.redeemedCount || 0;

    const conversionRate = counts.QR_SCAN > 0
      ? (((counts.COUPON_REDEEM || 0) / counts.QR_SCAN) * 100).toFixed(1)
      : '0.0';

    res.status(200).json({
      success: true,
      analytics: {
        campaignTitle: offer.title,
        campaignStatus: offer.campaignStatus || offer.status,
        totalQrScans: qrRecord?.totalScans || counts.QR_SCAN || 0,
        totalOfferViews: counts.OFFER_VIEW || 0,
        couponsClaimed: counts.COUPON_CLAIM || 0,
        couponsCopied: counts.COUPON_COPY || 0,
        couponsApplied: counts.COUPON_APPLY || 0,
        couponsRedeemed: totalRedeemed,
        issuedCount: totalIssued,
        remainingCoupons: Math.max(0, totalLimit - totalIssued),
        totalLimit,
        conversionRate: `${conversionRate}%`,
        startDate: offer.startDate,
        expiryDate: offer.expiryDate,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Analytics summary across all campaigns
 * @route   GET /api/offers/analytics/summary
 * @access  Private/Admin
 */
const getAnalyticsSummary = async (req, res, next) => {
  try {
    const summary = await Offer.aggregate([
      { $match: { isQrCard: true } },
      {
        $group: {
          _id: null,
          totalCampaigns: { $sum: 1 },
          activeCampaigns: { $sum: { $cond: [{ $eq: ['$campaignStatus', 'ACTIVE'] }, 1, 0] } },
          totalScans: { $sum: '$scanCount' },
          totalIssued: { $sum: '$issuedCount' },
          totalRedeemed: { $sum: '$redeemedCount' },
        },
      },
    ]);

    const result = summary[0] || {
      totalCampaigns: 0,
      activeCampaigns: 0,
      totalScans: 0,
      totalIssued: 0,
      totalRedeemed: 0,
    };

    res.status(200).json({ success: true, summary: result });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get redemption list for a campaign
 * @route   GET /api/offers/:id/redemptions
 * @access  Private/Admin
 */
const getCampaignRedemptions = async (req, res, next) => {
  try {
    const offer = await _findOffer(req.params.id);
    if (!offer) return res.status(404).json({ success: false, message: 'Campaign not found.' });

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { offerId: offer._id, status: 'REDEEMED' };
    const total = await IssuedCoupon.countDocuments(filter);
    const redemptions = await IssuedCoupon.find(filter)
      .sort({ redeemedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('customerId', 'name email phone');

    res.status(200).json({
      success: true,
      count: redemptions.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      redemptions,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Internal helper ──────────────────────────────────────────────────────────

const _findOffer = async (id) => {
  let offer = await Offer.findOne({ $or: [{ id }, { _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : undefined }] }).catch(() => null);
  if (!offer && id.match(/^[0-9a-fA-F]{24}$/)) {
    offer = await Offer.findById(id).catch(() => null);
  }
  return offer;
};

module.exports = {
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
};
