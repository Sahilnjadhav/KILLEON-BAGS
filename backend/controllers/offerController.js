const Offer = require('../models/Offer');

/**
 * @desc    Get all offers (filters active for public, supports ?isQrCard=true)
 * @route   GET /api/offers
 * @access  Public / Admin
 */
const getOffers = async (req, res, next) => {
  try {
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    const query = {};

    if (!isAdmin) {
      query.status = 'active';
    } else if (req.query.status) {
      query.status = req.query.status;
    }

    if (req.query.isQrCard !== undefined) {
      query.isQrCard = req.query.isQrCard === 'true';
    }

    const offers = await Offer.find(query).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: offers.length,
      offers,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single offer by ID or code
 * @route   GET /api/offers/:id
 * @access  Public
 */
const getOfferById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let offer = await Offer.findOne({ $or: [{ id }, { code: id.toUpperCase() }] });
    if (!offer && id.match(/^[0-9a-fA-F]{24}$/)) {
      offer = await Offer.findById(id);
    }

    if (!offer) {
      return res.status(404).json({
        success: false,
        message: `Offer '${id}' not found.`,
      });
    }

    res.status(200).json({
      success: true,
      offer,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new offer or QR pass
 * @route   POST /api/offers
 * @access  Private/Admin
 */
const createOffer = async (req, res, next) => {
  try {
    const {
      title,
      description,
      badge,
      code,
      couponCode,
      type,
      value,
      discountText,
      minOrder,
      minOrderValue,
      maxDiscount,
      startDate,
      expiryDate,
      usageLimit,
      claimLimit,
      perCustomerLimit,
      eligibleCategories,
      terms,
      isQrCard,
      status,
      qrTargetUrl,
    } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: 'Please provide offer title.',
      });
    }

    const offerCode = (code || couponCode || '').trim().toUpperCase();

    const offer = await Offer.create({
      id: req.body.id || (isQrCard ? `qr-${Date.now()}` : `off-${Date.now()}`),
      title: title.trim(),
      description: description || '',
      badge: badge || '',
      code: offerCode,
      couponCode: offerCode,
      type: type || 'percent',
      value: Number(value) || 0,
      discountText: discountText || '',
      minOrder: Number(minOrder ?? minOrderValue ?? 0),
      minOrderValue: Number(minOrderValue ?? minOrder ?? 0),
      maxDiscount: maxDiscount ? Number(maxDiscount) : null,
      startDate: startDate ? new Date(startDate) : new Date(),
      expiryDate: expiryDate ? new Date(expiryDate) : null,
      usageLimit: Number(usageLimit || claimLimit) || 500,
      claimLimit: Number(claimLimit || usageLimit) || 200,
      perCustomerLimit: Number(perCustomerLimit) || 1,
      eligibleCategories: Array.isArray(eligibleCategories) ? eligibleCategories : [],
      terms: Array.isArray(terms) ? terms : [],
      isQrCard: Boolean(isQrCard),
      status: status || 'active',
      qrTargetUrl: qrTargetUrl || '',
    });

    res.status(201).json({
      success: true,
      message: 'Offer created successfully.',
      offer,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing offer
 * @route   PUT /api/offers/:id
 * @access  Private/Admin
 */
const updateOffer = async (req, res, next) => {
  try {
    const { id } = req.params;

    let offer = await Offer.findOne({ $or: [{ id }, { code: id.toUpperCase() }] });
    if (!offer && id.match(/^[0-9a-fA-F]{24}$/)) {
      offer = await Offer.findById(id);
    }

    if (!offer) {
      return res.status(404).json({
        success: false,
        message: `Offer '${id}' not found.`,
      });
    }

    const fields = [
      'title',
      'description',
      'badge',
      'code',
      'couponCode',
      'type',
      'value',
      'discountText',
      'minOrder',
      'minOrderValue',
      'maxDiscount',
      'startDate',
      'expiryDate',
      'usageLimit',
      'claimLimit',
      'perCustomerLimit',
      'eligibleCategories',
      'terms',
      'isQrCard',
      'status',
      'qrTargetUrl',
      'scanCount',
      'claimsCount',
      'usageCount',
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        offer[f] = req.body[f];
      }
    });

    const updated = await offer.save();

    res.status(200).json({
      success: true,
      message: 'Offer updated successfully.',
      offer: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete an offer
 * @route   DELETE /api/offers/:id
 * @access  Private/Admin
 */
const deleteOffer = async (req, res, next) => {
  try {
    const { id } = req.params;

    let offer = await Offer.findOne({ $or: [{ id }, { code: id.toUpperCase() }] });
    if (!offer && id.match(/^[0-9a-fA-F]{24}$/)) {
      offer = await Offer.findById(id);
    }

    if (!offer) {
      return res.status(404).json({
        success: false,
        message: `Offer '${id}' not found.`,
      });
    }

    await offer.deleteOne();

    res.status(200).json({
      success: true,
      message: `Offer '${offer.title}' deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Claim or scan an offer / QR pass
 * @route   POST /api/offers/:id/claim
 * @access  Public
 */
const claimOffer = async (req, res, next) => {
  try {
    const { id } = req.params;

    let offer = await Offer.findOne({ $or: [{ id }, { code: id.toUpperCase() }] });
    if (!offer && id.match(/^[0-9a-fA-F]{24}$/)) {
      offer = await Offer.findById(id);
    }

    if (!offer) {
      return res.status(404).json({
        success: false,
        message: `Offer '${id}' not found.`,
      });
    }

    if (offer.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'This offer is no longer active.',
      });
    }

    // Increment scan / claim
    offer.claimsCount = (offer.claimsCount || 0) + 1;
    offer.usageCount = (offer.usageCount || 0) + 1;
    offer.scanCount = (offer.scanCount || 0) + 1;
    await offer.save();

    res.status(200).json({
      success: true,
      message: 'Offer privilege claimed successfully!',
      offer: {
        id: offer.id,
        title: offer.title,
        code: offer.code,
        discountText: offer.discountText || `${offer.value}% OFF`,
        minOrder: offer.minOrder,
        expiryDate: offer.expiryDate,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getOffers,
  getOfferById,
  createOffer,
  updateOffer,
  deleteOffer,
  claimOffer,
};
