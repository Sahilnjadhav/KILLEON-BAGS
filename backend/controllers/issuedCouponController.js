/**
 * IssuedCoupon Controller — KILLEON BAGS
 *
 * Handles:
 *   POST /api/coupons/claim     → Claim a coupon via QR token
 *   POST /api/coupons/validate  → Validate coupon at checkout (server-side, unified)
 *   POST /api/coupons/apply     → Mark coupon as APPLIED (cart stage)
 *   POST /api/coupons/redeem    → Mark coupon as REDEEMED after confirmed order
 *   GET  /api/coupons/my-coupons → List coupons for current user/guest
 */

const crypto = require('crypto');
const Offer = require('../models/Offer');
const QRCode = require('../models/QRCode');
const IssuedCoupon = require('../models/IssuedCoupon');
const OfferAnalytics = require('../models/OfferAnalytics');
const CouponUsage = require('../models/CouponUsage');
const Coupon = require('../models/Coupon');
const { ownerFilter: buildOwnerFilter, findCustomerUsage, getActiveUsedCount, checkCampaignRestriction } = require('./couponController');

// ─── Helpers ──────────────────────────────────────────────────────────────────

const generateUniqueCouponCode = async () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  let attempts = 0;
  do {
    let suffix = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      suffix += chars[bytes[i] % chars.length];
    }
    code = `KILL${suffix}`;
    attempts++;
    if (attempts > 20) throw new Error('Could not generate unique coupon code after 20 attempts.');
  } while (await IssuedCoupon.exists({ couponCode: code }));
  return code;
};

const resolveDiscountType = (offer) => {
  const t = (offer.discountType || offer.type || 'PERCENTAGE').toUpperCase();
  if (t === 'PERCENT' || t === 'PERCENTAGE') return 'PERCENTAGE';
  if (t === 'FLAT' || t === 'FIXED') return 'FIXED';
  return 'FREE_SHIPPING';
};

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
  } catch { /* analytics must not break main flow */ }
};

// ─── Controllers ─────────────────────────────────────────────────────────────

/**
 * @desc    Claim a coupon after QR scan
 *          Accepts the QR token or the offerId directly (for cases where the
 *          landing page already knows the offer).
 * @route   POST /api/coupons/claim
 * @access  Public (optional auth)
 */
const claimCoupon = async (req, res, next) => {
  let resolvedOfferId = null;

  try {
    const { token, offerId: bodyOfferId } = req.body;
    const customerId = req.user ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || req.body.guestSessionId || null;

    if (!token && !bodyOfferId) {
      return res.status(400).json({ success: false, message: 'Provide QR token or offerId.' });
    }
    if (!customerId && !guestSessionId) {
      return res.status(400).json({ success: false, message: 'Guest session ID (x-guest-id) is required for anonymous claims.' });
    }

    // Resolve offer
    let offer;
    if (token) {
      const tokenHash = QRCode.hashToken(token);
      const qrRecord = await QRCode.findOne({ tokenHash });
      if (!qrRecord || qrRecord.status === 'revoked') {
        return res.status(404).json({ success: false, message: 'QR token not found or revoked.' });
      }
      offer = await Offer.findById(qrRecord.offerId);
    } else {
      offer = await Offer.findOne({
        $or: [
          { _id: bodyOfferId.match(/^[0-9a-fA-F]{24}$/) ? bodyOfferId : undefined },
          { id: bodyOfferId },
        ],
      });
    }

    if (!offer) {
      return res.status(404).json({ success: false, message: 'Offer not found.' });
    }
    resolvedOfferId = offer._id;

    // Validate campaign is active
    const { valid, reason } = validateCampaignActive(offer);
    if (!valid) {
      return res.status(400).json({ success: false, message: reason });
    }

    // Check if already claimed by this customer/guest (including unreconciled guest record)
    const existingQuery = customerId
      ? guestSessionId
        ? { offerId: offer._id, $or: [{ customerId }, { customerId: null, guestSessionId }] }
        : { offerId: offer._id, customerId }
      : { offerId: offer._id, guestSessionId };

    const existing = await IssuedCoupon.findOne(existingQuery);
    if (existing) {
      if (existing.status === 'REDEEMED') {
        return res.status(400).json({
          success: false,
          alreadyUsed: true,
          alreadyClaimed: true,
          status: 'ALREADY_USED',
          message: 'You have already redeemed your coupon for this campaign.',
          coupon: {
            couponCode: existing.couponCode,
            discountType: existing.discountType,
            discountValue: existing.discountValue,
            minOrderValue: existing.minOrderValue,
            maxDiscount: existing.maxDiscount,
            expiryDate: existing.expiryDate,
            status: existing.status,
          },
        });
      }
      if (existing.status === 'EXPIRED' || new Date() > new Date(existing.expiryDate)) {
        return res.status(400).json({ success: false, status: 'EXPIRED', message: 'Your previously claimed coupon has expired.' });
      }
      return res.status(200).json({
        success: true,
        message: 'You already have a coupon for this campaign.',
        alreadyClaimed: true,
        status: 'ALREADY_CLAIMED',
        coupon: {
          couponCode: existing.couponCode,
          discountType: existing.discountType,
          discountValue: existing.discountValue,
          minOrderValue: existing.minOrderValue,
          maxDiscount: existing.maxDiscount,
          expiryDate: existing.expiryDate,
          status: existing.status,
        },
      });
    }

    // Atomically increment issuedCount and check totalCouponLimit
    const updated = await Offer.findOneAndUpdate(
      {
        _id: offer._id,
        $or: [
          { totalCouponLimit: { $lte: 0 } },
          { $expr: { $lt: ['$issuedCount', '$totalCouponLimit'] } },
        ],
      },
      { $inc: { issuedCount: 1, claimsCount: 1, usageCount: 1 } },
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ success: false, message: 'All coupons for this campaign have been claimed.' });
    }

    // Determine coupon code
    let couponCode;
    if (offer.couponDistributionType === 'SHARED') {
      couponCode = offer.sharedCouponCode || offer.code || offer.couponCode;
      if (!couponCode) {
        return res.status(500).json({ success: false, message: 'Shared coupon code not configured.' });
      }
    } else {
      couponCode = await generateUniqueCouponCode();
    }

    // Set expiry: campaign expiry or 30 days from now, whichever is sooner
    const campaignExpiry = offer.expiryDate || offer.validUntil;
    const thirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const couponExpiry = campaignExpiry
      ? new Date(Math.min(new Date(campaignExpiry).getTime(), thirtyDays.getTime()))
      : thirtyDays;

    const issuedCoupon = await IssuedCoupon.create({
      offerId: offer._id,
      customerId: customerId || null,
      guestSessionId: guestSessionId || null,
      couponCode,
      discountType: resolveDiscountType(offer),
      discountValue: Number(offer.discountValue || offer.value || 0),
      minOrderValue: Number(offer.minOrderValue || offer.minOrder || 0),
      maxDiscount: offer.maxDiscount || null,
      expiryDate: couponExpiry,
      status: 'CLAIMED',
    });

    await trackEvent('COUPON_CLAIM', offer._id, customerId, guestSessionId, {
      issuedCouponId: issuedCoupon._id,
    });

    res.status(201).json({
      success: true,
      status: 'CLAIMED',
      message: 'Coupon claimed successfully!',
      coupon: {
        couponCode: issuedCoupon.couponCode,
        discountType: issuedCoupon.discountType,
        discountValue: issuedCoupon.discountValue,
        minOrderValue: issuedCoupon.minOrderValue,
        maxDiscount: issuedCoupon.maxDiscount,
        expiryDate: issuedCoupon.expiryDate,
        status: issuedCoupon.status,
        offerId: offer._id,
        offerTitle: offer.title,
      },
    });
  } catch (error) {
    // Duplicate key = already claimed (race condition)
    if (error.code === 11000 && resolvedOfferId) {
      const gId = req.headers['x-guest-id'] || req.body.guestSessionId || null;
      const existing = await IssuedCoupon.findOne(
        req.user
          ? { offerId: resolvedOfferId, customerId: req.user._id }
          : { offerId: resolvedOfferId, guestSessionId: gId }
      );
      if (existing) {
        if (existing.status === 'REDEEMED') {
          return res.status(400).json({
            success: false,
            alreadyUsed: true,
            alreadyClaimed: true,
            status: 'ALREADY_USED',
            message: 'You have already redeemed your coupon for this campaign.',
            coupon: { couponCode: existing.couponCode, status: existing.status },
          });
        }
        return res.status(200).json({
          success: true,
          alreadyClaimed: true,
          status: 'ALREADY_CLAIMED',
          message: 'You already have a coupon for this campaign.',
          coupon: {
            couponCode: existing.couponCode,
            discountType: existing.discountType,
            discountValue: existing.discountValue,
            minOrderValue: existing.minOrderValue,
            maxDiscount: existing.maxDiscount,
            expiryDate: existing.expiryDate,
            status: existing.status,
          },
        });
      }
    }
    next(error);
  }
};

/**
 * @desc    Validate a coupon code at checkout — full server-side validation
 *          Works for both IssuedCoupons (QR flow) AND admin Coupon codes.
 * @route   POST /api/coupons/validate
 * @access  Public
 */
const validateCouponAtCheckout = async (req, res, next) => {
  try {
    const { code, subtotal, cartTotal, categoryIds = [] } = req.body;
    const totalToCheck = Number(subtotal ?? cartTotal ?? 0);
    const customerId = req.user ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || req.body.guestSessionId || null;

    if (!code) {
      return res.status(400).json({ success: false, message: 'Coupon code is required.' });
    }
    const cleanCode = code.trim().toUpperCase();

    // 1. Check IssuedCoupon (QR flow) — look for THIS user's record with this code
    const ownerQuery = customerId
      ? guestSessionId
        ? { couponCode: cleanCode, $or: [{ customerId }, { customerId: null, guestSessionId }] }
        : { couponCode: cleanCode, customerId }
      : { couponCode: cleanCode, guestSessionId };

    const issuedCoupon = await IssuedCoupon.findOne(ownerQuery);

    if (issuedCoupon) {
      return await _validateIssuedCoupon(issuedCoupon, totalToCheck, customerId, guestSessionId, cleanCode, res);
    }

    // If this code exists as a personal QR issued coupon belonging to another customer, block with 403
    const belongsToOther = await IssuedCoupon.exists({ couponCode: cleanCode });
    if (belongsToOther) {
      return res.status(403).json({
        success: false,
        valid: false,
        message: 'This personal QR coupon belongs to another customer or session.',
      });
    }

    // 2. Fall back to admin Coupon model
    const adminCoupon = await Coupon.findOne({ code: cleanCode });
    if (!adminCoupon) {
      return res.status(404).json({ success: false, valid: false, message: `Coupon '${cleanCode}' not found.` });
    }

    return await _validateAdminCoupon(adminCoupon, totalToCheck, categoryIds, cleanCode, customerId, guestSessionId, res);
  } catch (error) {
    next(error);
  }
};

const _validateIssuedCoupon = async (issuedCoupon, total, customerId, guestSessionId, cleanCode, res) => {
  // Ownership check
  const isOwner = customerId
    ? (issuedCoupon.customerId?.toString() === customerId.toString() ||
        (!issuedCoupon.customerId && issuedCoupon.guestSessionId === guestSessionId))
    : issuedCoupon.guestSessionId === guestSessionId;

  if (!isOwner) {
    return res.status(403).json({ success: false, valid: false, message: 'This coupon does not belong to your account.' });
  }

  if (issuedCoupon.status === 'REDEEMED') {
    return res.status(400).json({
      success: false,
      valid: false,
      status: 'ALREADY_USED',
      isAlreadyUsed: true,
      message: 'This coupon has already been used.',
    });
  }
  if (issuedCoupon.status === 'CANCELLED' || issuedCoupon.status === 'EXPIRED') {
    return res.status(400).json({
      success: false,
      valid: false,
      status: issuedCoupon.status,
      message: `Coupon is ${issuedCoupon.status.toLowerCase()}.`,
    });
  }
  if (new Date() > new Date(issuedCoupon.expiryDate)) {
    await IssuedCoupon.findByIdAndUpdate(issuedCoupon._id, { status: 'EXPIRED' });
    return res.status(400).json({ success: false, valid: false, status: 'EXPIRED', message: 'This coupon has expired.' });
  }

  const minOrder = issuedCoupon.minOrderValue || 0;
  if (total < minOrder) {
    return res.status(400).json({
      success: false, valid: false,
      message: `Minimum order of ₹${minOrder.toLocaleString('en-IN')} required. (Current: ₹${total.toLocaleString('en-IN')})`,
    });
  }

  // Also validate parent campaign is still active
  const offer = await Offer.findById(issuedCoupon.offerId);
  if (offer) {
    const { valid, reason } = validateCampaignActive(offer);
    if (!valid) {
      const campStatus = (offer.campaignStatus || offer.status || '').toUpperCase();
      return res.status(400).json({
        success: false,
        valid: false,
        status: campStatus === 'INACTIVE' ? 'INACTIVE' : campStatus === 'EXPIRED' ? 'EXPIRED' : 'INACTIVE',
        message: reason,
      });
    }
  }

  const discount = _calculateDiscount(issuedCoupon.discountType, issuedCoupon.discountValue, issuedCoupon.maxDiscount, total);

  return res.status(200).json({
    success: true,
    valid: true,
    source: 'issued_coupon',
    message: `Coupon '${cleanCode}' applied!`,
    coupon: {
      code: issuedCoupon.couponCode,
      type: issuedCoupon.discountType,
      discountValue: issuedCoupon.discountValue,
      discountAmount: Math.round(discount),
      finalTotal: Math.max(0, Math.round(total - discount)),
      issuedCouponId: issuedCoupon._id,
    },
  });
};

const _validateAdminCoupon = async (coupon, total, categoryIds, cleanCode, customerId, guestSessionId, res) => {
  if (!coupon.active || coupon.status !== 'active') {
    return res.status(400).json({ success: false, valid: false, status: 'INACTIVE', message: `Coupon '${cleanCode}' is not active.` });
  }
  if (new Date() > new Date(coupon.expiryDate)) {
    return res.status(400).json({ success: false, valid: false, status: 'EXPIRED', message: `Coupon '${cleanCode}' has expired.` });
  }
  if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
    return res.status(400).json({ success: false, valid: false, status: 'GLOBAL_LIMIT_REACHED', message: `Coupon '${cleanCode}' usage limit reached.` });
  }
  const minOrder = coupon.minOrderValue || coupon.minOrder || 0;
  if (total < minOrder) {
    return res.status(400).json({
      success: false, valid: false,
      message: `Minimum order of ₹${minOrder.toLocaleString('en-IN')} required.`,
    });
  }

  if (Array.isArray(coupon.eligibleCategoryIds) && coupon.eligibleCategoryIds.length > 0) {
    const hasMatch = Array.isArray(categoryIds) && categoryIds.some((id) => coupon.eligibleCategoryIds.includes(id));
    if (!hasMatch) {
      return res.status(400).json({ success: false, valid: false, message: `Coupon '${cleanCode}' is restricted to selected categories.` });
    }
  }

  // ── Per-customer usage limit check ───────────────────────────────────────
  const perCustomerLimit = coupon.perCustomerLimit || 1;
  if (customerId || guestSessionId) {
    const usageDoc = await findCustomerUsage(cleanCode, customerId, guestSessionId);
    const activeUsed = getActiveUsedCount(usageDoc);
    if (activeUsed >= perCustomerLimit) {
      return res.status(400).json({
        success: false,
        valid: false,
        status: 'USED',
        isAlreadyUsed: true,
        message: `You have already used this coupon${perCustomerLimit > 1 ? ` ${activeUsed} time(s)` : ''}. Each customer can use this coupon only ${perCustomerLimit === 1 ? 'once' : `${perCustomerLimit} times`}.`,
        customerStatus: { usedCount: activeUsed, remaining: 0, perCustomerLimit, status: 'USED' },
      });
    }
  }

  // ── Campaign restriction check ────────────────────────────────────────────
  const restrictedBy = await checkCampaignRestriction(coupon._id, customerId, guestSessionId);
  if (restrictedBy) {
    return res.status(400).json({
      success: false,
      valid: false,
      status: 'CAMPAIGN_RESTRICTED',
      isCampaignRestricted: true,
      message: `You have already redeemed a coupon from the "${restrictedBy}" campaign. Only one coupon per campaign is allowed per customer.`,
      customerStatus: { status: 'CAMPAIGN_RESTRICTED', campaignRestrictedBy: restrictedBy },
    });
  }

  let discount = 0;
  if (coupon.type === 'percentage' || coupon.type === 'percent') {
    const raw = (total * coupon.discountValue) / 100;
    discount = coupon.maxDiscountAmount ? Math.min(raw, coupon.maxDiscountAmount) : raw;
  } else if (coupon.type === 'fixed' || coupon.type === 'flat') {
    discount = Math.min(coupon.discountValue, total);
  }

  return res.status(200).json({
    success: true,
    valid: true,
    source: 'admin_coupon',
    message: `Coupon '${cleanCode}' applied!`,
    coupon: {
      code: coupon.code,
      type: coupon.type,
      discountValue: coupon.discountValue,
      discountAmount: Math.round(discount),
      finalTotal: Math.max(0, Math.round(total - discount)),
      perCustomerLimit,
    },
  });
};

/**
 * @desc    Mark an issued coupon as APPLIED (placed in cart/session)
 * @route   POST /api/coupons/apply
 * @access  Public (optional auth)
 */
const applyCoupon = async (req, res, next) => {
  try {
    const { code } = req.body;
    const customerId = req.user ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || req.body.guestSessionId || null;

    const cleanCode = code?.trim().toUpperCase();
    if (!cleanCode) return res.status(400).json({ success: false, message: 'Coupon code required.' });

    const issuedCoupon = await IssuedCoupon.findOne({ couponCode: cleanCode });
    if (!issuedCoupon) {
      return res.status(200).json({ success: true, message: 'Admin coupon applied (no issued record).' });
    }

    // Only update to APPLIED if currently CLAIMED
    if (issuedCoupon.status === 'CLAIMED') {
      await IssuedCoupon.findByIdAndUpdate(issuedCoupon._id, { status: 'APPLIED' });
    }

    await OfferAnalytics.create({
      offerId: issuedCoupon.offerId,
      eventType: 'COUPON_APPLY',
      customerId: customerId || null,
      guestSessionId: guestSessionId || null,
      issuedCouponId: issuedCoupon._id,
      timestamp: new Date(),
    }).catch(() => {});

    res.status(200).json({ success: true, message: 'Coupon marked as applied.' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Redeem a coupon after a successful confirmed order
 *          Called internally by orderController — not exposed to public directly.
 * @route   POST /api/coupons/redeem   (also called internally)
 * @access  Private (or internal)
 */
const redeemCoupon = async (req, res, next) => {
  try {
    const { code, orderId } = req.body;
    const cleanCode = code?.trim().toUpperCase();
    if (!cleanCode || !orderId) {
      return res.status(400).json({ success: false, message: 'code and orderId are required.' });
    }

    const result = await _redeemIssuedCoupon(cleanCode, orderId, req.user?._id, req.headers['x-guest-id']);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

/**
 * Internal helper used by orderController to redeem a coupon.
 * Does not send HTTP responses — returns plain objects.
 */
const _redeemIssuedCoupon = async (cleanCode, orderId, customerId, guestSessionId) => {
  // Find the specific user's coupon record (supporting unreconciled guest session fallback)
  const ownerQuery = customerId
    ? guestSessionId
      ? { couponCode: cleanCode, $or: [{ customerId }, { customerId: null, guestSessionId }] }
      : { couponCode: cleanCode, customerId }
    : guestSessionId
      ? { couponCode: cleanCode, guestSessionId }
      : { couponCode: cleanCode };

  const issuedCoupon = await IssuedCoupon.findOne(ownerQuery);
  if (!issuedCoupon) return { success: false, message: 'Coupon not found in issued coupons.' };

  if (issuedCoupon.status === 'REDEEMED') {
    if (issuedCoupon.orderId === orderId) {
      return { success: true, alreadyRecorded: true, message: 'Coupon already redeemed for this order.' };
    }
    return { success: false, message: 'Coupon already redeemed.' };
  }

  // Atomically update to REDEEMED only if status is CLAIMED or APPLIED
  const updateFields = { status: 'REDEEMED', redeemedAt: new Date(), orderId };
  if (customerId && !issuedCoupon.customerId) {
    updateFields.customerId = customerId;
  }

  const updated = await IssuedCoupon.findOneAndUpdate(
    { _id: issuedCoupon._id, status: { $in: ['CLAIMED', 'APPLIED'] } },
    updateFields,
    { new: true }
  );

  if (!updated) {
    return { success: false, message: 'Coupon cannot be redeemed at this time.' };
  }

  // Increment campaign redemption counter
  await Offer.findByIdAndUpdate(issuedCoupon.offerId, { $inc: { redeemedCount: 1 } });

  await OfferAnalytics.create({
    offerId: issuedCoupon.offerId,
    eventType: 'COUPON_REDEEM',
    customerId: customerId || null,
    guestSessionId: guestSessionId || null,
    issuedCouponId: issuedCoupon._id,
    orderId,
    timestamp: new Date(),
  }).catch(() => {});

  return { success: true, message: 'Coupon redeemed.' };
};

/**
 * @desc    Get all coupons for authenticated user or guest
 * @route   GET /api/coupons/my-coupons
 * @access  Public (optional auth)
 */
const getMyCoupons = async (req, res, next) => {
  try {
    const customerId = req.user ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || req.query.guestSessionId || null;

    if (!customerId && !guestSessionId) {
      return res.status(400).json({ success: false, message: 'Authentication or guest session ID required.' });
    }

    const filter = customerId
      ? guestSessionId
        ? { $or: [{ customerId }, { customerId: null, guestSessionId }] }
        : { customerId }
      : { guestSessionId };

    const coupons = await IssuedCoupon.find(filter)
      .sort({ claimedAt: -1 })
      .populate('offerId', 'title campaignName description bannerImage status campaignStatus expiryDate');

    // Expire stale coupons on read and resolve effective campaign status
    const now = new Date();
    const result = await Promise.all(
      coupons.map(async (c) => {
        const obj = c.toObject();
        const offerStatus = (obj.offerId?.campaignStatus || obj.offerId?.status || 'ACTIVE').toUpperCase();
        if ((c.status === 'CLAIMED' || c.status === 'APPLIED') && new Date(c.expiryDate) < now) {
          await IssuedCoupon.findByIdAndUpdate(c._id, { status: 'EXPIRED' });
          return { ...obj, status: 'EXPIRED', effectiveStatus: 'EXPIRED' };
        }
        if (c.status !== 'REDEEMED' && offerStatus === 'INACTIVE') {
          return { ...obj, effectiveStatus: 'INACTIVE' };
        }
        return { ...obj, effectiveStatus: c.status === 'REDEEMED' ? 'USED' : c.status };
      })
    );

    res.status(200).json({
      success: true,
      count: result.length,
      coupons: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  claimCoupon,
  validateCouponAtCheckout,
  applyCoupon,
  redeemCoupon,
  getMyCoupons,
  _redeemIssuedCoupon,
};

// Helper: calculate discount amount
function _calculateDiscount(discountType, discountValue, maxDiscount, total) {
  if (discountType === 'PERCENTAGE') {
    const raw = (total * discountValue) / 100;
    return maxDiscount ? Math.min(raw, maxDiscount) : raw;
  } else if (discountType === 'FIXED') {
    return Math.min(discountValue, total);
  }
  return 0;
}
