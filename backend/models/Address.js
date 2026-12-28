const mongoose = require('mongoose');

const AddressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
    },
    mobileNumber: {
      type: String,
      trim: true,
    },
    houseBuilding: {
      type: String,
      required: [true, 'House/Flat/Building information is required'],
      trim: true,
    },
    houseNumber: {
      type: String,
      trim: true,
    },
    street: {
      type: String,
      required: [true, 'Street/Area details are required'],
      trim: true,
    },
    locality: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, 'PIN code is required'],
      trim: true,
    },
    pinCode: {
      type: String,
      trim: true,
    },
    landmark: {
      type: String,
      trim: true,
      default: '',
    },
    addressType: {
      type: String,
      enum: ['Home', 'Work', 'Other'],
      default: 'Home',
    },
    type: {
      type: String,
      enum: ['Home', 'Work', 'Other'],
      default: 'Home',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        // Normalize dual field naming conventions
        ret.phone = ret.phone || ret.mobileNumber || '';
        ret.mobileNumber = ret.mobileNumber || ret.phone || '';
        ret.houseBuilding = ret.houseBuilding || ret.houseNumber || '';
        ret.houseNumber = ret.houseNumber || ret.houseBuilding || '';
        ret.pincode = ret.pincode || ret.pinCode || '';
        ret.pinCode = ret.pinCode || ret.pincode || '';
        ret.addressType = ret.addressType || ret.type || 'Home';
        ret.type = ret.type || ret.addressType || 'Home';
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(doc, ret) {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Pre-save hook to synchronize dual-naming fields
AddressSchema.pre('save', function (next) {
  if (this.phone && !this.mobileNumber) this.mobileNumber = this.phone;
  if (this.mobileNumber && !this.phone) this.phone = this.mobileNumber;
  if (this.houseBuilding && !this.houseNumber) this.houseNumber = this.houseBuilding;
  if (this.houseNumber && !this.houseBuilding) this.houseBuilding = this.houseNumber;
  if (this.pincode && !this.pinCode) this.pinCode = this.pincode;
  if (this.pinCode && !this.pincode) this.pincode = this.pinCode;
  if (this.addressType && !this.type) this.type = this.addressType;
  if (this.type && !this.addressType) this.addressType = this.type;
  next();
});

module.exports = mongoose.model('Address', AddressSchema);
