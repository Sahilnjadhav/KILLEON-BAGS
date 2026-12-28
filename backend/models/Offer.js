const mongoose = require('mongoose');

const OfferSchema = new mongoose.Schema(
  {
    // ── Legacy / Admin-panel fields (preserved) ──────────────────────────────
    id: {
      type: String,
      index: true,
    },
    offerId: {
      type: String,
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Please provide offer title'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    badge: {
      type: String,
      trim: true,
      default: '',
    },
    code: {
      type: String,
      uppercase: true,
      trim: true,
      index: true,
    },
    couponCode: {
      type: String,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['percent', 'flat', 'free_shipping', 'percentage', 'fixed'],
      default: 'percent',
    },
    value: {
      type: Number,
      default: 0,
    },
    discount: {
      type: String,
      default: '',
    },
    discountText: {
      type: String,
      default: '',
    },
    minOrder: {
      type: Number,
      default: 0,
    },
    minOrderValue: {
      type: Number,
      default: 0,
    },
    maxDiscount: {
      type: Number,
      default: null,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    validFrom: {
      type: Date,
    },
    expiryDate: {
      type: Date,
      index: true,
    },
    validUntil: {
      type: Date,
    },
    usageLimit: {
      type: Number,
      default: 500,
    },
    claimLimit: {
      type: Number,
      default: 200,
    },
    perCustomerLimit: {
      type: Number,
      default: 1,
    },
    usageCount: {
      type: Number,
      default: 0,
    },
    claimsCount: {
      type: Number,
      default: 0,
    },
    scanCount: {
      type: Number,
      default: 0,
    },
    qrTargetUrl: {
      type: String,
      default: '',
    },
    eligibleCategories: {
      type: [String],
      default: [],
    },
    terms: {
      type: [String],
      default: [],
    },
    isQrCard: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'expired', 'ACTIVE', 'SCHEDULED', 'INACTIVE', 'EXPIRED'],
      default: 'active',
      index: true,
    },

    // ── New QR Campaign fields ────────────────────────────────────────────────
    campaignName: {
      type: String,
      trim: true,
      default: '',
    },
    bannerImage: {
      type: String,
      default: '',
    },
    // Canonical discount type (uppercase) for campaign engine
    discountType: {
      type: String,
      enum: ['PERCENTAGE', 'FIXED', 'FREE_SHIPPING'],
      default: 'PERCENTAGE',
    },
    discountValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    // UNIQUE = individual code per customer; SHARED = one code for everyone
    couponDistributionType: {
      type: String,
      enum: ['UNIQUE', 'SHARED'],
      default: 'UNIQUE',
    },
    // The shared coupon code used when distributionType === SHARED
    sharedCouponCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    // Hard cap on total coupons issued across all customers
    totalCouponLimit: {
      type: Number,
      default: 500,
    },
    // Count of issued coupons (atomic increments)
    issuedCount: {
      type: Number,
      default: 0,
    },
    // Count of REDEEMED (confirmed order) coupons
    redeemedCount: {
      type: Number,
      default: 0,
    },
    termsAndConditions: {
      type: [String],
      default: [],
    },
    // Campaign status enum aligned with spec
    campaignStatus: {
      type: String,
      enum: ['ACTIVE', 'SCHEDULED', 'INACTIVE', 'EXPIRED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

OfferSchema.pre('save', function (next) {
  if (!this.id) {
    this.id = this.isQrCard ? `qr-${Date.now()}` : `off-${Date.now()}`;
  }

  // Sync code and couponCode
  if (this.code && !this.couponCode) {
    this.couponCode = this.code;
  } else if (this.couponCode && !this.code) {
    this.code = this.couponCode;
  }

  // Sync discount text
  if (this.discountText && !this.discount) {
    this.discount = this.discountText;
  } else if (this.discount && !this.discountText) {
    this.discountText = this.discount;
  }

  // Sync dates
  if (this.startDate && !this.validFrom) this.validFrom = this.startDate;
  if (this.validFrom && !this.startDate) this.startDate = this.validFrom;
  if (this.expiryDate && !this.validUntil) this.validUntil = this.expiryDate;
  if (this.validUntil && !this.expiryDate) this.expiryDate = this.validUntil;

  // Sync min order
  if (this.minOrder != null && this.minOrderValue == null) this.minOrderValue = this.minOrder;
  if (this.minOrderValue != null && this.minOrder == null) this.minOrder = this.minOrderValue;

  // Sync usage and claims
  if (this.claimsCount != null && this.usageCount == 0) this.usageCount = this.claimsCount;

  // Sync new campaign fields to legacy fields
  if (this.discountValue && !this.value) this.value = this.discountValue;
  if (this.value && !this.discountValue) this.discountValue = this.value;

  // Sync discountType <-> type
  if (this.discountType === 'PERCENTAGE') this.type = 'percentage';
  else if (this.discountType === 'FIXED') this.type = 'flat';
  else if (this.discountType === 'FREE_SHIPPING') this.type = 'free_shipping';

  // Sync campaignStatus <-> status
  if (this.campaignStatus === 'ACTIVE' && this.status === 'active') {/* in sync */}
  else if (this.campaignStatus === 'INACTIVE') this.status = 'inactive';
  else if (this.campaignStatus === 'EXPIRED') this.status = 'expired';
  else if (this.status === 'inactive') this.campaignStatus = 'INACTIVE';
  else if (this.status === 'expired') this.campaignStatus = 'EXPIRED';

  // Sync totalCouponLimit <-> usageLimit
  if (this.totalCouponLimit && !this.usageLimit) this.usageLimit = this.totalCouponLimit;
  if (this.usageLimit && !this.totalCouponLimit) this.totalCouponLimit = this.usageLimit;

  // issuedCount <-> claimsCount
  if (this.issuedCount > this.claimsCount) this.claimsCount = this.issuedCount;

  next();
});

module.exports = mongoose.model('Offer', OfferSchema);
