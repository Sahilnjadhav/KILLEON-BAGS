/**
 * Coupon Controller — KILLEON BAGS
 *
 * Handles:
 *  - Admin CRUD for Coupon documents
 *  - Admin CRUD for CouponCampaign groups
 *  - Per-customer status checks (7 statuses)
 *  - Validation with per-customer + campaign restriction checks
 *
 * Customer-facing statuses:
 *   AVAILABLE            → not used, eligible to apply
 *   CLAIMED              → used at least once, still has remaining uses
 *   ALREADY_CLAIMED      → tried to claim but already holds this code (QR flow alias)
 *   USED / ALREADY_USED  → used up to per-customer limit
 *   CAMPAIGN_RESTRICTED  → redeemed another coupon from the same campaign
 *   EXPIRED              → past expiry date
 *   INACTIVE             → admin disabled
 *   GLOBAL_LIMIT_REACHED → global usageLimit exhausted
 */

const Coupon = require('../models/Coupon');
const CouponUsage = require('../models/CouponUsage');
const CouponCampaign = require('../models/CouponCampaign');
const IssuedCoupon = require('../models/IssuedCoupon');

// ─── Shared helpers (exported for orderController / issuedCouponController) ───

/**
 * Build the ownership filter for CouponUsage lookups.
 */
const ownerFilter = (customerId, guestSessionId, couponCode) => {
  if (customerId) return { couponCode, customerId };
  if (guestSessionId) return { couponCode, guestSessionId };
  return null;
};

/**
 * Find the active CouponUsage record for a customer or guest.
 * If customer is authenticated, checks their customerId record first, and also
 * checks any unreconciled guestSessionId record (customerId: null) so guest
 * redemptions cannot be bypassed after login.
 */
const findCustomerUsage = async (couponCode, customerId, guestSessionId) => {
  if (customerId) {
    const byCustomer = await CouponUsage.findOne({ couponCode, customerId }).lean();
    if (byCustomer) return byCustomer;
    if (guestSessionId) {
      return await CouponUsage.findOne({ couponCode, customerId: null, guestSessionId }).lean();
    }
    return null;
  }
  if (guestSessionId) {
    return await CouponUsage.findOne({ couponCode, guestSessionId }).lean();
  }
  return null;
};

/**
 * Count non-cancelled redemptions for a customer on a given coupon.
 * Uses usageHistory when populated to avoid double-subtraction when usedCount
 * is also decremented on cancellation.
 */
const getActiveUsedCount = (usageDoc) => {
  if (!usageDoc) return 0;
  if (Array.isArray(usageDoc.usageHistory) && usageDoc.usageHistory.length > 0) {
    return usageDoc.usageHistory.filter((h) => !h.cancelled).length;
  }
  return Math.max(0, usageDoc.usedCount || 0);
};

/**
 * Check whether the customer has redeemed ANY other coupon that belongs to the
 * same restricted campaign as `couponId`.
 *
 * Returns the campaign name if restricted, null if not.
 */
const checkCampaignRestriction = async (couponId, customerId, guestSessionId) => {
  if (!couponId) return null;
  if (!customerId && !guestSessionId) return null;

  // Find campaigns that contain this coupon AND have restriction enabled
  const campaigns = await CouponCampaign.find({
    couponIds: couponId,
    restrictOnePerCustomer: true,
    status: 'active',
  }).lean();

  if (!campaigns.length) return null;

  for (const campaign of campaigns) {
    const siblingIds = campaign.couponIds.filter(
      (id) => id.toString() !== couponId.toString()
    );
    if (!siblingIds.length) continue;

    // Get sibling coupon codes
    const siblings = await Coupon.find({ _id: { $in: siblingIds } }).select('code').lean();
    const siblingCodes = siblings.map((s) => s.code);
    if (!siblingCodes.length) continue;

    // Check if customer or unreconciled guest has ANY active (non-cancelled) usage of a sibling
    const actorFilter = customerId
      ? guestSessionId
        ? {
            couponCode: { $in: siblingCodes },
            usedCount: { $gt: 0 },
            $or: [{ customerId }, { customerId: null, guestSessionId }],
          }
        : { couponCode: { $in: siblingCodes }, customerId, usedCount: { $gt: 0 } }
      : { couponCode: { $in: siblingCodes }, guestSessionId, usedCount: { $gt: 0 } };

    const hits = await CouponUsage.find(actorFilter).lean();
    if (hits.some((hit) => getActiveUsedCount(hit) > 0)) {
      return campaign.name;
    }
  }

  return null;
};

/**
 * Build the full 7-state customerStatus object for a coupon.
 */
const buildCustomerStatus = async (coupon, customerId, guestSessionId) => {
  const perCustomerLimit = coupon.perCustomerLimit || 1;
  const now = new Date();
  const isExpired = coupon.expiryDate && new Date(coupon.expiryDate) < now;
  const isInactive = !coupon.active || coupon.status !== 'active';
  const isGloballyExhausted = coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit;

  let usedCount = 0;

  if (customerId || guestSessionId) {
    const usageDoc = await findCustomerUsage(coupon.code, customerId, guestSessionId);
    usedCount = getActiveUsedCount(usageDoc);
  }

  const remaining = Math.max(0, perCustomerLimit - usedCount);
  const isUsed = remaining === 0 && usedCount > 0;

  // Campaign restriction check (only needed when coupon is otherwise eligible)
  let campaignRestrictedBy = null;
  if (!isExpired && !isInactive && !isUsed) {
    campaignRestrictedBy = await checkCampaignRestriction(coupon._id, customerId, guestSessionId);
  }

  let status;
  if (isExpired) status = 'EXPIRED';
  else if (isInactive) status = 'INACTIVE';
  else if (isGloballyExhausted) status = 'GLOBAL_LIMIT_REACHED';
  else if (isUsed) status = 'USED';
  else if (campaignRestrictedBy) status = 'CAMPAIGN_RESTRICTED';
  else if (usedCount > 0) status = 'CLAIMED';
  else status = 'AVAILABLE';

  return {
    usedCount,
    remaining,
    perCustomerLimit,
    isUsed,
    isAlreadyUsed: isUsed,
    isClaimed: usedCount > 0,
    status,
    campaignRestrictedBy,
    isEligible: status === 'AVAILABLE' || status === 'CLAIMED',
  };
};

// ─── Admin CRUD: Coupons ───────────────────────────────────────────────────────

/**
 * @desc    Get all coupons (admin: all; public: active non-expired with customerStatus)
 * @route   GET /api/coupons
 * @access  Public / Admin
 */
const getCoupons = async (req, res, next) => {
  try {
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    const includeAll = req.query.includeAll === 'true';
    const query = {};

    if (!isAdmin && !includeAll) {
      query.active = true;
      query.status = 'active';
      query.expiryDate = { $gte: new Date() };
    } else if (req.query.status) {
      query.status = req.query.status;
    }

    const coupons = await Coupon.find(query).sort({ createdAt: -1 });

    const customerId = req.user && !isAdmin ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || null;

    if (customerId || guestSessionId || includeAll) {
      // Build customerStatus for every coupon in parallel
      const enriched = await Promise.all(
        coupons.map(async (coupon) => {
          const cs = await buildCustomerStatus(coupon, customerId, guestSessionId);
          return { ...coupon.toObject(), customerStatus: cs };
        })
      );
      return res.status(200).json({ success: true, count: enriched.length, coupons: enriched });
    }

    res.status(200).json({ success: true, count: coupons.length, coupons });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get customer-specific status for a single coupon code (all 7 states)
 * @route   GET /api/coupons/status/:code
 * @access  Public (optional auth)
 */
const getCouponStatus = async (req, res, next) => {
  try {
    const cleanCode = (req.params.code || '').trim().toUpperCase();
    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Coupon code is required.' });
    }

    const coupon = await Coupon.findOne({ code: cleanCode });
    if (!coupon) {
      return res.status(404).json({ success: false, message: `Coupon '${cleanCode}' not found.` });
    }

    const customerId = req.user ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || null;

    const cs = await buildCustomerStatus(coupon, customerId, guestSessionId);

    res.status(200).json({
      success: true,
      code: coupon.code,
      status: cs.status,
      customerStatus: cs,
      coupon: {
        type: coupon.type,
        discountValue: coupon.discountValue,
        minOrderValue: coupon.minOrderValue || 0,
        maxDiscountAmount: coupon.maxDiscountAmount,
        expiryDate: coupon.expiryDate,
        status: coupon.status,
        active: coupon.active,
        globalUsageCount: coupon.usageCount,
        globalUsageLimit: coupon.usageLimit,
        perCustomerLimit: coupon.perCustomerLimit || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Validate coupon at checkout — full server-side check including campaign restriction
 * @route   POST /api/coupons/validate  (also called from issuedCouponController fallback)
 * @access  Public
 */
const validateCoupon = async (req, res, next) => {
  try {
    const { code, cartTotal = 0, subtotal, categoryIds = [] } = req.body;
    const totalToCheck = Number(subtotal ?? cartTotal ?? 0);
    const cleanCode = (code || '').trim().toUpperCase();

    if (!cleanCode) {
      return res.status(400).json({ success: false, message: 'Please provide a coupon code.' });
    }

    const customerId = req.user ? req.user._id : null;
    const guestSessionId = req.headers['x-guest-id'] || req.body.guestSessionId || null;

    const coupon = await Coupon.findOne({ code: cleanCode });
    if (!coupon) {
      return res.status(404).json({ success: false, valid: false, message: `Coupon '${cleanCode}' does not exist.` });
    }

    if (!coupon.active || coupon.status !== 'active') {
      return res.status(400).json({ success: false, valid: false, status: 'INACTIVE', message: `Coupon '${cleanCode}' is not active.` });
    }

    const now = new Date();
    if (coupon.expiryDate && now > coupon.expiryDate) {
      return res.status(400).json({ success: false, valid: false, status: 'EXPIRED', message: `Coupon '${cleanCode}' has expired.` });
    }

    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
      return res.status(400).json({ success: false, valid: false, status: 'GLOBAL_LIMIT_REACHED', message: `Coupon '${cleanCode}' has reached its global usage limit.` });
    }

    // ── Per-customer limit check ──────────────────────────────────────────────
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

    // ── Minimum order check ───────────────────────────────────────────────────
    const minOrder = coupon.minOrderValue || coupon.minOrder || 0;
    if (totalToCheck < minOrder) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: `Coupon '${cleanCode}' requires a minimum order of ₹${minOrder.toLocaleString('en-IN')}. (Current: ₹${totalToCheck.toLocaleString('en-IN')})`,
      });
    }

    // ── Category eligibility check ────────────────────────────────────────────
    if (Array.isArray(coupon.eligibleCategoryIds) && coupon.eligibleCategoryIds.length > 0) {
      if (Array.isArray(categoryIds) && categoryIds.length > 0) {
        const hasMatchingCat = categoryIds.some((cid) => coupon.eligibleCategoryIds.includes(cid));
        if (!hasMatchingCat) {
          return res.status(400).json({
            success: false,
            valid: false,
            message: `Coupon '${cleanCode}' is only applicable to selected bag collections.`,
          });
        }
      }
    }

    // ── Calculate discount ────────────────────────────────────────────────────
    let discount = 0;
    if (coupon.type === 'percentage' || coupon.type === 'percent') {
      const rawDiscount = (totalToCheck * coupon.discountValue) / 100;
      discount = coupon.maxDiscountAmount ? Math.min(rawDiscount, coupon.maxDiscountAmount) : rawDiscount;
    } else if (coupon.type === 'fixed' || coupon.type === 'flat') {
      discount = Math.min(coupon.discountValue, totalToCheck);
    }

    res.status(200).json({
      success: true,
      valid: true,
      source: 'admin_coupon',
      message: `Coupon '${cleanCode}' applied successfully!`,
      coupon: {
        code: coupon.code,
        type: coupon.type,
        discountValue: coupon.discountValue,
        description: coupon.description,
        discountAmount: Math.round(discount),
        finalTotal: Math.max(0, Math.round(totalToCheck - discount)),
        perCustomerLimit,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new coupon
 * @route   POST /api/coupons
 * @access  Private/Admin
 */
const createCoupon = async (req, res, next) => {
  try {
    const {
      code, description, type, discountValue, value,
      minOrderValue, minOrder, maxDiscountAmount,
      startDate, expiryDate, usageLimit, perCustomerLimit,
      eligibleCategoryIds, status, active,
    } = req.body;

    if (!code || (!discountValue && !value && type !== 'free_shipping') || !expiryDate) {
      return res.status(400).json({ success: false, message: 'Please provide coupon code, discount value, and expiration date.' });
    }

    const cleanCode = code.trim().toUpperCase();
    const existing = await Coupon.findOne({ code: cleanCode });
    if (existing) {
      return res.status(400).json({ success: false, message: `Coupon '${cleanCode}' already exists.` });
    }

    const coupon = await Coupon.create({
      code: cleanCode,
      description: description || '',
      type: type || 'percentage',
      discountValue: Number(discountValue ?? value ?? 0),
      value: Number(value ?? discountValue ?? 0),
      minOrderValue: Number(minOrderValue ?? minOrder ?? 0),
      minOrder: Number(minOrder ?? minOrderValue ?? 0),
      maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
      startDate: startDate ? new Date(startDate) : new Date(),
      expiryDate: new Date(expiryDate),
      usageLimit: Number(usageLimit) || 1000,
      perCustomerLimit: Number(perCustomerLimit) || 1,
      eligibleCategoryIds: Array.isArray(eligibleCategoryIds) ? eligibleCategoryIds : [],
      status: status || 'active',
      active: active !== undefined ? Boolean(active) : true,
    });

    res.status(201).json({ success: true, message: `Coupon '${cleanCode}' created.`, coupon });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing coupon
 * @route   PUT /api/coupons/:id
 * @access  Private/Admin
 */
const updateCoupon = async (req, res, next) => {
  try {
    const { id } = req.params;

    let coupon = await Coupon.findById(id);
    if (!coupon) coupon = await Coupon.findOne({ code: id.toUpperCase() });
    if (!coupon) {
      return res.status(404).json({ success: false, message: `Coupon '${id}' not found.` });
    }

    const updatable = [
      'description', 'type', 'discountValue', 'value',
      'minOrderValue', 'minOrder', 'maxDiscountAmount',
      'startDate', 'expiryDate', 'usageLimit', 'perCustomerLimit',
      'eligibleCategoryIds', 'status', 'active',
    ];
    updatable.forEach((field) => {
      if (req.body[field] !== undefined) coupon[field] = req.body[field];
    });

    if (req.body.code && req.body.code.trim().toUpperCase() !== coupon.code) {
      const newCode = req.body.code.trim().toUpperCase();
      const dup = await Coupon.findOne({ code: newCode, _id: { $ne: coupon._id } });
      if (dup) {
        return res.status(400).json({ success: false, message: `Coupon '${newCode}' already exists.` });
      }
      coupon.code = newCode;
    }

    const updated = await coupon.save();
    res.status(200).json({ success: true, message: `Coupon '${coupon.code}' updated.`, coupon: updated });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete coupon
 * @route   DELETE /api/coupons/:id
 * @access  Private/Admin
 */
const deleteCoupon = async (req, res, next) => {
  try {
    const { id } = req.params;
    let coupon = await Coupon.findById(id);
    if (!coupon) coupon = await Coupon.findOne({ code: id.toUpperCase() });
    if (!coupon) {
      return res.status(404).json({ success: false, message: `Coupon '${id}' not found.` });
    }

    // Remove from any campaigns
    await CouponCampaign.updateMany({ couponIds: coupon._id }, { $pull: { couponIds: coupon._id } });

    await coupon.deleteOne();
    res.status(200).json({ success: true, message: `Coupon '${coupon.code}' deleted.` });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get usage statistics & customer redemption history for a single coupon (Admin)
 * @route   GET /api/coupons/:id/redemptions
 * @access  Private/Admin
 */
const getCouponRedemptions = async (req, res, next) => {
  try {
    const { id } = req.params;
    let coupon = null;
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      coupon = await Coupon.findById(id).lean();
    }
    if (!coupon) {
      coupon = await Coupon.findOne({ code: id.toUpperCase() }).lean();
    }
    if (!coupon) {
      return res.status(404).json({ success: false, message: `Coupon '${id}' not found.` });
    }

    const usageDocs = await CouponUsage.find({
      $or: [{ couponId: coupon._id }, { couponCode: coupon.code }],
    })
      .populate('customerId', 'name email phone')
      .sort({ updatedAt: -1 })
      .lean();

    const redemptions = [];
    let activeRedemptions = 0;
    let cancelledRedemptions = 0;
    let totalDiscountGranted = 0;

    for (const doc of usageDocs) {
      const customerName = doc.customerId?.name || (doc.guestSessionId ? 'Guest Customer' : 'Customer');
      const customerEmail = doc.customerId?.email || doc.guestSessionId || '—';
      const isGuest = !doc.customerId;

      if (Array.isArray(doc.usageHistory) && doc.usageHistory.length > 0) {
        for (const h of doc.usageHistory) {
          if (h.cancelled) cancelledRedemptions++;
          else {
            activeRedemptions++;
            totalDiscountGranted += Number(h.discountAmount) || 0;
          }
          redemptions.push({
            usageId: doc._id,
            customerId: doc.customerId?._id || null,
            guestSessionId: doc.guestSessionId || null,
            isGuest,
            customerName,
            customerEmail,
            orderId: h.orderId,
            orderNumber: h.orderNumber || h.orderId,
            discountAmount: Number(h.discountAmount) || 0,
            usedAt: h.usedAt || doc.updatedAt,
            cancelled: Boolean(h.cancelled),
            status: h.cancelled ? 'CANCELLED' : 'REDEEMED',
          });
        }
      } else if (doc.usedCount > 0) {
        activeRedemptions += doc.usedCount;
        redemptions.push({
          usageId: doc._id,
          customerId: doc.customerId?._id || null,
          guestSessionId: doc.guestSessionId || null,
          isGuest,
          customerName,
          customerEmail,
          orderId: '—',
          orderNumber: '—',
          discountAmount: 0,
          usedAt: doc.updatedAt,
          cancelled: false,
          status: 'REDEEMED',
        });
      }
    }

    redemptions.sort((a, b) => new Date(b.usedAt) - new Date(a.usedAt));

    res.status(200).json({
      success: true,
      coupon: {
        _id: coupon._id,
        code: coupon.code,
        usageCount: coupon.usageCount || 0,
        usageLimit: coupon.usageLimit || 0,
        perCustomerLimit: coupon.perCustomerLimit || 1,
      },
      stats: {
        totalOrders: redemptions.length,
        activeRedemptions,
        cancelledRedemptions,
        uniqueCustomers: usageDocs.length,
        totalDiscountGranted,
        remainingGlobalUses: coupon.usageLimit > 0 ? Math.max(0, coupon.usageLimit - (coupon.usageCount || 0)) : null,
      },
      redemptions,
    });
  } catch (error) {
    next(error);
  }
};

// ─── Admin CRUD: Campaigns ────────────────────────────────────────────────────

/**
 * @desc    Get all campaigns with their coupons populated
 * @route   GET /api/coupons/campaigns
 * @access  Private/Admin
 */
const getCampaigns = async (req, res, next) => {
  try {
    const campaigns = await CouponCampaign.find()
      .populate('couponIds', 'code description type discountValue status active expiryDate usageCount usageLimit perCustomerLimit')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: campaigns.length, campaigns });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a campaign
 * @route   POST /api/coupons/campaigns
 * @access  Private/Admin
 */
const createCampaign = async (req, res, next) => {
  try {
    const { name, description, couponIds = [], restrictOnePerCustomer = true, status = 'active' } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Campaign name is required.' });
    }

    const campaign = await CouponCampaign.create({
      name: name.trim(),
      description: description || '',
      couponIds,
      restrictOnePerCustomer: Boolean(restrictOnePerCustomer),
      status,
    });

    const populated = await campaign.populate('couponIds', 'code description type discountValue status');
    res.status(201).json({ success: true, message: `Campaign '${campaign.name}' created.`, campaign: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a campaign
 * @route   PUT /api/coupons/campaigns/:id
 * @access  Private/Admin
 */
const updateCampaign = async (req, res, next) => {
  try {
    const campaign = await CouponCampaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }

    ['name', 'description', 'couponIds', 'restrictOnePerCustomer', 'status'].forEach((f) => {
      if (req.body[f] !== undefined) campaign[f] = req.body[f];
    });

    const updated = await campaign.save();
    const populated = await updated.populate('couponIds', 'code description type discountValue status');
    res.status(200).json({ success: true, message: 'Campaign updated.', campaign: populated });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a campaign (coupons themselves are NOT deleted)
 * @route   DELETE /api/coupons/campaigns/:id
 * @access  Private/Admin
 */
const deleteCampaign = async (req, res, next) => {
  try {
    const campaign = await CouponCampaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }
    await campaign.deleteOne();
    res.status(200).json({ success: true, message: `Campaign '${campaign.name}' deleted.` });
  } catch (error) {
    next(error);
  }
};

/**
 * Reconcile any guest coupon usage & QR-issued coupons to an authenticated customer
 * when they register or log in using the same guest session ID.
 * Prevents guests from bypassing per-customer/campaign limits by logging in or signing up.
 */
const reconcileGuestCouponsToCustomer = async (userId, guestSessionId) => {
  if (!userId || !guestSessionId) return;

  try {
    // 1. Reconcile CouponUsage (admin coupons)
    const guestUsages = await CouponUsage.find({ guestSessionId, customerId: null });
    for (const gDoc of guestUsages) {
      const existingCustomerDoc = await CouponUsage.findOne({
        couponCode: gDoc.couponCode,
        customerId: userId,
      });

      if (!existingCustomerDoc) {
        gDoc.customerId = userId;
        await gDoc.save();
      } else {
        // Merge non-duplicate usageHistory entries
        const existingOrderIds = new Set(
          (existingCustomerDoc.usageHistory || []).map((h) => h.orderId)
        );
        const newEntries = (gDoc.usageHistory || []).filter(
          (h) => !existingOrderIds.has(h.orderId)
        );
        if (newEntries.length > 0) {
          existingCustomerDoc.usageHistory.push(...newEntries);
        }
        const activeCount = getActiveUsedCount(existingCustomerDoc);
        existingCustomerDoc.usedCount = activeCount;

        const coupon = await Coupon.findById(existingCustomerDoc.couponId).select('perCustomerLimit').lean();
        const limit = coupon?.perCustomerLimit || 1;
        existingCustomerDoc.status = activeCount >= limit ? 'LIMIT_REACHED' : 'ACTIVE';
        await existingCustomerDoc.save();

        await CouponUsage.deleteOne({ _id: gDoc._id });
      }
    }

    // 2. Reconcile IssuedCoupon (QR coupons)
    const guestIssued = await IssuedCoupon.find({ guestSessionId, customerId: null });
    for (const gIssued of guestIssued) {
      const existingCustomerIssued = await IssuedCoupon.findOne({
        offerId: gIssued.offerId,
        customerId: userId,
      });

      if (!existingCustomerIssued) {
        gIssued.customerId = userId;
        await gIssued.save();
      } else {
        // If guest coupon was REDEEMED and customer's wasn't, preserve REDEEMED state on customer's record
        if (gIssued.status === 'REDEEMED' && existingCustomerIssued.status !== 'REDEEMED') {
          existingCustomerIssued.status = 'REDEEMED';
          existingCustomerIssued.redeemedAt = gIssued.redeemedAt || new Date();
          existingCustomerIssued.orderId = gIssued.orderId;
          await existingCustomerIssued.save();
        }
        await IssuedCoupon.deleteOne({ _id: gIssued._id });
      }
    }
  } catch (err) {
    console.error('[reconcileGuestCouponsToCustomer] Non-fatal error:', err.message);
  }
};

module.exports = {
  // Coupon CRUD
  getCoupons,
  getCouponStatus,
  validateCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getCouponRedemptions,
  // Campaign CRUD
  getCampaigns,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  // Helpers shared with other controllers
  ownerFilter,
  findCustomerUsage,
  getActiveUsedCount,
  checkCampaignRestriction,
  buildCustomerStatus,
  reconcileGuestCouponsToCustomer,
};
