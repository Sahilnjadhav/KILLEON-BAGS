const mongoose = require('mongoose');

const WishlistSchema = new mongoose.Schema(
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
    productIds: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Ensure no duplicate product IDs in wishlist
WishlistSchema.pre('save', function (next) {
  if (Array.isArray(this.productIds)) {
    this.productIds = [...new Set(this.productIds.filter(Boolean))];
  }
  next();
});

module.exports = mongoose.model('Wishlist', WishlistSchema);
