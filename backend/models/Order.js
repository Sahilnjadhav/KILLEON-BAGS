const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      index: true,
    },
    variantId: {
      type: String,
      default: '',
    },
    productName: {
      type: String,
      required: true,
    },
    name: {
      type: String,
    },
    slug: {
      type: String,
      default: '',
    },
    sku: {
      type: String,
      default: '',
    },
    colorName: {
      type: String,
      default: '',
    },
    selectedColor: {
      type: String,
      default: '',
    },
    colorCode: {
      type: String,
      default: '',
    },
    styleName: {
      type: String,
      default: '',
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    purchasePrice: {
      type: Number,
      required: true,
      min: [0, 'Purchase price cannot be negative'],
    },
    price: {
      type: Number,
    },
    comparePrice: {
      type: Number,
      default: 0,
    },
    mrp: {
      type: Number,
      default: 0,
    },
    image: {
      type: String,
      default: '',
    },
    imageUrl: {
      type: String,
      default: '',
    },
    brand: {
      type: String,
      default: 'KILLEON BAGS',
    },
  },
  { _id: false }
);

const ShippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    street: { type: String, default: '' },
    houseBuilding: { type: String, default: '' },
    locality: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    landmark: { type: String, default: '' },
  },
  { _id: false }
);

const OrderTimelineSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const ReturnRequestSchema = new mongoose.Schema(
  {
    requested: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['none', 'review_pending', 'approved', 'rejected', 'completed'],
      default: 'none',
    },
    reason: { type: String, default: '' },
    date: { type: Date },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: String,
      index: true,
    },
    guestSessionId: {
      type: String,
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
    orderStatus: {
      type: String,
      enum: [
        'pending',
        'processing',
        'confirmed',
        'placed',
        'shipped',
        'out for delivery',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'refunded',
        'Placed',
        'Confirmed',
        'Shipped',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
        'Refunded',
      ],
      default: 'Placed',
      index: true,
    },
    status: {
      type: String,
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded', 'Pending Delivery', 'Paid'],
      default: 'pending',
      index: true,
    },
    paymentMethod: {
      type: String,
      default: 'Cash on Delivery (COD)',
    },
    items: [OrderItemSchema],
    subtotal: {
      type: Number,
      required: true,
      min: [0, 'Subtotal cannot be negative'],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
    },
    shippingFee: {
      type: Number,
      default: 0,
      min: [0, 'Shipping fee cannot be negative'],
    },
    total: {
      type: Number,
      required: true,
      min: [0, 'Total cannot be negative'],
    },
    couponCode: {
      type: String,
      default: null,
    },
    pricing: {
      subtotal: Number,
      shipping: Number,
      discount: Number,
      total: Number,
      couponCode: String,
    },
    shippingAddress: {
      type: ShippingAddressSchema,
      required: true,
    },
    trackingNumber: {
      type: String,
      default: '',
    },
    shippingNotes: {
      type: String,
      default: '',
    },
    timeline: [OrderTimelineSchema],
    returnRequest: {
      type: ReturnRequestSchema,
      default: () => ({ requested: false, status: 'none', reason: '', date: null }),
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save synchronization hook
OrderSchema.pre('save', function (next) {
  if (!this.id) {
    this.id = this.orderNumber;
  }
  if (!this.orderNumber && this.id) {
    this.orderNumber = this.id;
  }

  // Sync orderStatus and status
  if (this.orderStatus && !this.status) {
    this.status = this.orderStatus;
  } else if (this.status && !this.orderStatus) {
    this.orderStatus = this.status;
  }

  // Sync pricing object
  this.pricing = {
    subtotal: this.subtotal,
    shipping: this.shippingFee,
    discount: this.discount,
    total: this.total,
    couponCode: this.couponCode,
  };

  // Sync item fields
  if (Array.isArray(this.items)) {
    this.items.forEach((item) => {
      if (!item.name && item.productName) item.name = item.productName;
      if (!item.productName && item.name) item.productName = item.name;
      if (item.price == null && item.purchasePrice != null) item.price = item.purchasePrice;
      if (item.purchasePrice == null && item.price != null) item.purchasePrice = item.price;
      if (!item.imageUrl && item.image) item.imageUrl = item.image;
      if (!item.image && item.imageUrl) item.image = item.imageUrl;
      if (!item.selectedColor && item.colorName) item.selectedColor = item.colorName;
      if (!item.colorName && item.selectedColor) item.colorName = item.selectedColor;
    });
  }

  // Ensure initial timeline entry exists
  if (!this.timeline || this.timeline.length === 0) {
    this.timeline = [
      {
        status: this.orderStatus || 'Placed',
        timestamp: new Date(),
        note: 'Order placed and confirmed in the KILLEON system.',
      },
    ];
  }

  next();
});

module.exports = mongoose.model('Order', OrderSchema);
