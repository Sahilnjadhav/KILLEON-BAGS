const mongoose = require('mongoose');

const SubcategorySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      index: true,
    },
    categoryId: {
      type: String,
      required: [true, 'Please provide parent category ID'],
      index: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Please provide subcategory name'],
      trim: true,
      maxlength: [100, 'Subcategory name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Please provide subcategory slug'],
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
    imagePublicId: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

SubcategorySchema.pre('save', function (next) {
  if (!this.id) {
    this.id = `sub-${Date.now()}`;
  }
  next();
});

// Composite unique index on categoryId + slug to prevent duplicate subcategories within same category
SubcategorySchema.index({ categoryId: 1, slug: 1 }, { unique: true });

module.exports = mongoose.model('Subcategory', SubcategorySchema);
