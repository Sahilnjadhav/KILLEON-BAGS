const mongoose = require('mongoose');

const ProductImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { _id: false }
);

const VariantSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      default: () => `var-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    },
    productId: {
      type: String,
    },
    sku: {
      type: String,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
    },
    colorName: {
      type: String,
      trim: true,
      default: 'Default',
    },
    colorCode: {
      type: String,
      trim: true,
      default: '#3D2314',
    },
    styleName: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      min: [0, 'Variant price cannot be negative'],
    },
    comparePrice: {
      type: Number,
      min: [0, 'Variant compare price cannot be negative'],
      default: 0,
    },
    discountedPrice: {
      type: Number,
      min: [0, 'Variant discounted price cannot be negative'],
    },
    originalPrice: {
      type: Number,
      min: [0, 'Variant original price cannot be negative'],
    },
    discountPercentage: {
      type: Number,
      default: 0,
    },
    stock: {
      type: Number,
      default: 0,
      min: [0, 'Variant stock cannot be negative'],
    },
    image: {
      type: String,
      default: '',
    },
    imagePublicId: {
      type: String,
      trim: true,
      default: '',
    },
    images: [ProductImageSchema],
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { _id: false }
);

VariantSchema.pre('validate', function (next) {
  if (this.price == null && this.discountedPrice != null) {
    this.price = this.discountedPrice;
  } else if (this.discountedPrice == null && this.price != null) {
    this.discountedPrice = this.price;
  }
  if (this.comparePrice == null && this.originalPrice != null) {
    this.comparePrice = this.originalPrice;
  } else if (this.originalPrice == null && this.comparePrice != null) {
    this.originalPrice = this.comparePrice;
  }
  if (this.price == null && this.comparePrice != null) {
    this.price = this.comparePrice;
  }
  if (this.discountedPrice == null && this.price != null) {
    this.discountedPrice = this.price;
  }
  if (this.originalPrice == null && this.comparePrice != null) {
    this.originalPrice = this.comparePrice;
  }
  next();
});

const ProductSpecificationsSchema = new mongoose.Schema(
  {
    material: { type: String, trim: true, default: '' },
    dimensions: { type: String, trim: true, default: '' },
    weight: { type: String, trim: true, default: '' },
    capacity: { type: String, trim: true, default: '' },
    laptopCompatibility: { type: String, trim: true, default: '' },
    compartments: { type: String, trim: true, default: '' },
    pockets: { type: String, trim: true, default: '' },
    closureType: { type: String, trim: true, default: '' },
    strapType: { type: String, trim: true, default: '' },
    handleType: { type: String, trim: true, default: '' },
    waterResistance: { type: String, trim: true, default: '' },
    suitableFor: { type: String, trim: true, default: '' },
    carryingStyle: { type: String, trim: true, default: '' },
    additionalSpecifications: { type: String, trim: true, default: '' },
    additionalSpecs: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const ProductSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Please provide product name'],
      trim: true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
      index: true,
    },
    slug: {
      type: String,
      required: [true, 'Please provide product slug'],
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
    categoryId: {
      type: String,
      required: [true, 'Please provide category identifier'],
      index: true,
      trim: true,
    },
    subcategoryId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    brand: {
      type: String,
      trim: true,
      default: 'KILLEON BAGS',
    },
    material: {
      type: String,
      trim: true,
      default: '',
    },
    basePrice: {
      type: Number,
      required: [true, 'Please provide base price'],
      min: [0, 'Base price cannot be negative'],
    },
    comparePrice: {
      type: Number,
      min: [0, 'Compare price cannot be negative'],
      default: 0,
    },
    // Aliases for user-website compatibility
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
    },
    mrp: {
      type: Number,
      min: [0, 'MRP cannot be negative'],
    },
    baseSku: {
      type: String,
      trim: true,
      default: '',
    },
    sku: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'draft', 'archived'],
      default: 'active',
      index: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isBestseller: {
      type: Boolean,
      default: false,
      index: true,
    },
    isNew: {
      type: Boolean,
      default: false,
      index: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
    bestseller: {
      type: Boolean,
      default: false,
    },
    newArrival: {
      type: Boolean,
      default: false,
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: [0, 'Stock quantity cannot be negative'],
    },
    rating: {
      type: Number,
      default: 4.8,
      min: [1, 'Minimum rating is 1'],
      max: [5, 'Maximum rating is 5'],
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: [0, 'Review count cannot be negative'],
    },
    dimensions: {
      type: String,
      default: '',
    },
    weight: {
      type: String,
      default: '',
    },
    warranty: {
      type: String,
      default: '1-Year Limited Bag Warranty',
    },
    features: {
      type: [String],
      default: [],
    },
    availableColors: {
      type: [String],
      default: [],
    },
    images: {
      type: [ProductImageSchema],
      default: [],
    },
    imageUrls: {
      type: [String],
      default: [],
    },
    seoTitle: {
      type: String,
      trim: true,
      default: '',
    },
    seoDescription: {
      type: String,
      trim: true,
      default: '',
    },
    // Technical Specifications & Fit
    specifications: {
      type: ProductSpecificationsSchema,
      default: () => ({}),
    },
    variants: [VariantSchema],
  },
  {
    timestamps: true,
    suppressReservedKeysWarning: true,
  }
);

// Pre-save synchronization hook to ensure dual compatibility
ProductSchema.pre('save', function (next) {
  // Sync basePrice and price
  if (this.basePrice != null && this.price == null) {
    this.price = this.basePrice;
  } else if (this.price != null && this.basePrice == null) {
    this.basePrice = this.price;
  }

  // Sync comparePrice and mrp
  if (this.comparePrice != null && this.mrp == null) {
    this.mrp = this.comparePrice;
  } else if (this.mrp != null && this.comparePrice == null) {
    this.comparePrice = this.mrp;
  }

  // Sync sku and baseSku
  if (this.baseSku && !this.sku) {
    this.sku = this.baseSku;
  } else if (this.sku && !this.baseSku) {
    this.baseSku = this.sku;
  }

  // Sync specifications.additionalSpecifications <-> additionalSpecs
  if (this.specifications) {
    if (this.specifications.additionalSpecifications && !this.specifications.additionalSpecs) {
      this.specifications.additionalSpecs = this.specifications.additionalSpecifications;
    } else if (this.specifications.additionalSpecs && !this.specifications.additionalSpecifications) {
      this.specifications.additionalSpecifications = this.specifications.additionalSpecs;
    }
  }

  // Sync boolean flags
  if (this.isFeatured != null) this.featured = this.isFeatured;
  if (this.isBestseller != null) this.bestseller = this.isBestseller;
  if (this.isNew != null) this.newArrival = this.isNew;
  this.active = this.status === 'active';

  // Sync images array and imageUrls string array for dual compatibility
  if (Array.isArray(this.images) && this.images.length > 0) {
    this.imageUrls = this.images.map((img) => (typeof img === 'string' ? img : img?.url || ''));
  } else if (Array.isArray(this.imageUrls) && this.imageUrls.length > 0 && (!this.images || this.images.length === 0)) {
    this.images = this.imageUrls.map((url) => ({ url, publicId: '' }));
  }

  // Calculate total stock from variants if present
  if (Array.isArray(this.variants) && this.variants.length > 0) {
    this.stockQuantity = this.variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);

    // Normalize variant prices and image
    this.variants.forEach((v) => {
      v.productId = this.id || this.slug;
      if (!v.discountedPrice) v.discountedPrice = v.price;
      if (!v.originalPrice) v.originalPrice = v.comparePrice || v.price;
      if (v.originalPrice > v.price && v.originalPrice > 0) {
        v.discountPercentage = Math.round(((v.originalPrice - v.price) / v.originalPrice) * 100);
      }
      if (Array.isArray(v.images) && v.images.length > 0) {
        const first = v.images[0];
        v.image = typeof first === 'object' ? (first.url || '') : (first || '');
        v.imagePublicId = typeof first === 'object' ? (first.publicId || '') : (v.imagePublicId || '');
      } else if (v.image) {
        v.images = [{ url: v.image, publicId: v.imagePublicId || '' }];
      }
    });

    // Populate availableColors if empty
    if (!this.availableColors || this.availableColors.length === 0) {
      this.availableColors = [...new Set(this.variants.map((v) => v.colorName).filter(Boolean))];
    }
  }

  if (!this.id) {
    this.id = this.slug || `prod-${Date.now()}`;
  }

  next();
});

// Text index for search across name, description, brand, and material
ProductSchema.index({
  name: 'text',
  description: 'text',
  brand: 'text',
  material: 'text',
});

module.exports = mongoose.model('Product', ProductSchema);
