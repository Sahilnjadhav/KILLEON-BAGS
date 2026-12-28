const mongoose = require('mongoose');

const CategorySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Please provide category name'],
      unique: true,
      trim: true,
      maxlength: [100, 'Category name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Please provide category slug'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    imagePublicId: {
      type: String,
      trim: true,
      default: '',
    },
    itemCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-sync image and imageUrl, and auto-sync id with _id or slug
CategorySchema.pre('save', function (next) {
  if (this.image && !this.imageUrl) {
    this.imageUrl = this.image;
  } else if (this.imageUrl && !this.image) {
    this.image = this.imageUrl;
  }

  if (this.isFeatured && !this.featured) {
    this.featured = this.isFeatured;
  } else if (this.featured && !this.isFeatured) {
    this.isFeatured = this.featured;
  }

  if (!this.id) {
    this.id = this.slug || `cat-${Date.now()}`;
  }

  next();
});

module.exports = mongoose.model('Category', CategorySchema);
