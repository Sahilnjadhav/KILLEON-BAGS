const mongoose = require('mongoose');

const CartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      index: true,
    },
    id: {
      type: String,
    },
    cartKey: {
      type: String,
    },
    variantId: {
      type: String,
      default: null,
    },
    variantName: {
      type: String,
      default: '',
    },
    name: {
      type: String,
      required: true,
    },
    color: {
      type: String,
      default: 'Default',
    },
    selectedColor: {
      type: String,
      default: 'Default',
    },
    style: {
      type: String,
      default: '',
    },
    sku: {
      type: String,
      default: '',
    },
    imageUrl: {
      type: String,
      default: '',
    },
    price: {
      type: Number,
      required: true,
      min: [0, 'Cart item price cannot be negative'],
    },
    originalPrice: {
      type: Number,
      default: 0,
    },
    discountPercentage: {
      type: Number,
      default: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    maxStock: {
      type: Number,
      default: 99,
    },
  },
  { _id: false }
);

const CartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      sparse: true,
      index: true,
    },
    guestId: {
      type: String,
      sparse: true,
      index: true,
    },
    items: [CartItemSchema],
  },
  {
    timestamps: true,
  }
);

CartSchema.pre('save', function (next) {
  if (Array.isArray(this.items)) {
    this.items.forEach((item) => {
      if (!item.id && item.productId) item.id = item.productId;
      if (!item.color && item.selectedColor) item.color = item.selectedColor;
      if (!item.selectedColor && item.color) item.selectedColor = item.color;
      if (!item.cartKey) {
        item.cartKey = `${item.productId}__${item.variantId || item.selectedColor || 'default'}`;
      }
    });
  }
  next();
});

module.exports = mongoose.model('Cart', CartSchema);
