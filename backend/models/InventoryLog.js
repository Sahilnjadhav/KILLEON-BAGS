const mongoose = require('mongoose');

const InventoryLogSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      index: true,
    },
    productId: {
      type: String,
      required: true,
      index: true,
    },
    productName: {
      type: String,
      required: true,
    },
    variantId: {
      type: String,
      default: '',
    },
    sku: {
      type: String,
      default: '',
    },
    previousStock: {
      type: Number,
      required: true,
    },
    adjustment: {
      type: Number,
      required: true,
    },
    newStock: {
      type: Number,
      required: true,
    },
    reason: {
      type: String,
      default: 'Manual adjustment',
    },
    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedBy: {
      type: String,
      default: 'Administrator',
    },
  },
  {
    timestamps: true,
  }
);

InventoryLogSchema.pre('save', function (next) {
  if (!this.id) {
    this.id = `log-${Date.now()}`;
  }
  next();
});

module.exports = mongoose.model('InventoryLog', InventoryLogSchema);
