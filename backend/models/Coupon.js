const mongoose = require('mongoose');

const CouponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Please provide coupon code'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: ['percentage', 'fixed', 'percent', 'flat', 'free_shipping'],
      default: 'percentage',
    },
    discountValue: {
      type: Number,
      required: true,
      min: [0, 'Discount value cannot be negative'],
    },
    value: {
      type: Number,
    },
    minOrderValue: {
      type: Number,
      default: 0,
      min: [0, 'Minimum order value cannot be negative'],
    },
    minOrder: {
      type: Number,
    },
    maxDiscountAmount: {
      type: Number,
      default: null,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: [true, 'Please provide coupon expiration date'],
      index: true,
    },
    usageLimit: {
      type: Number,
      default: 1000,
    },
    perCustomerLimit: {
      type: Number,
      default: 1,
    },
    usageCount: {
      type: Number,
      default: 0,
    },
    eligibleCategoryIds: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'expired'],
      default: 'active',
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

CouponSchema.pre('save', function (next) {
  if (this.discountValue != null && this.value == null) {
    this.value = this.discountValue;
  } else if (this.value != null && this.discountValue == null) {
    this.discountValue = this.value;
  }

  if (this.minOrderValue != null && this.minOrder == null) {
    this.minOrder = this.minOrderValue;
  } else if (this.minOrder != null && this.minOrderValue == null) {
    this.minOrderValue = this.minOrder;
  }

  this.active = this.status === 'active';
  next();
});

module.exports = mongoose.model('Coupon', CouponSchema);
