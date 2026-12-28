const mongoose = require('mongoose');

const StoreSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Please provide store name'],
      trim: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    mainImage: {
      type: String,
      default: '',
    },
    imageUrl: {
      type: String,
      default: '',
    },
    mainImagePublicId: {
      type: String,
      default: '',
    },
    galleryImages: {
      type: [String],
      default: [],
    },
    galleryImageAssets: {
      type: [
        {
          url: { type: String, default: '' },
          publicId: { type: String, default: '' },
        },
      ],
      default: [],
    },
    address: {
      type: String,
      required: [true, 'Please provide store street address'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'Please provide city'],
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: [true, 'Please provide state'],
      trim: true,
    },
    pincode: {
      type: String,
      default: '',
    },
    phone: {
      type: String,
      default: '',
    },
    email: {
      type: String,
      default: '',
    },
    openingHours: {
      type: String,
      default: 'Mon – Sun: 10:30 AM – 9:00 PM',
    },
    status: {
      type: String,
      enum: ['active', 'coming_soon', 'closed', 'inactive'],
      default: 'active',
      index: true,
    },
    mapUrl: {
      type: String,
      default: '',
    },
    mapQuery: {
      type: String,
      default: '',
    },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
  },
  {
    timestamps: true,
  }
);

StoreSchema.pre('save', function (next) {
  if (!this.id) {
    this.id = `store-${Date.now()}`;
  }

  // Sync mainImage and imageUrl
  if (this.mainImage && !this.imageUrl) {
    this.imageUrl = this.mainImage;
  } else if (this.imageUrl && !this.mainImage) {
    this.mainImage = this.imageUrl;
  }

  next();
});

module.exports = mongoose.model('Store', StoreSchema);
