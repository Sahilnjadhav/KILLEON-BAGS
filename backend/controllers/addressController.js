const Address = require('../models/Address');
const User = require('../models/User');

/**
 * Helper to synchronize a user's savedAddresses array on the User document
 * Keeps User.savedAddresses in sync with the addresses collection
 */
const syncUserSavedAddresses = async (userId) => {
  try {
    const addresses = await Address.find({ userId }).sort({ isDefault: -1, createdAt: -1 });
    await User.findByIdAndUpdate(userId, {
      savedAddresses: addresses.map((a) => ({
        id: a._id.toString(),
        fullName: a.fullName,
        phone: a.phone || a.mobileNumber || '',
        pincode: a.pincode || a.pinCode || '',
        houseBuilding: a.houseBuilding || a.houseNumber || '',
        street: a.street,
        locality: a.locality || '',
        city: a.city,
        state: a.state,
        landmark: a.landmark || '',
        type: a.addressType || a.type || 'Home',
        isDefault: Boolean(a.isDefault),
      })),
    });
  } catch (err) {
    console.error('[AddressController] Error synchronizing user savedAddresses:', err.message);
  }
};

/**
 * @desc    Add a new delivery address for the authenticated user
 * @route   POST /api/addresses
 * @access  Private (Authenticated User)
 */
const addAddress = async (req, res, next) => {
  try {
    const {
      fullName,
      phone,
      mobileNumber,
      houseBuilding,
      houseNumber,
      street,
      locality,
      city,
      state,
      pincode,
      pinCode,
      landmark,
      addressType,
      type,
      isDefault,
    } = req.body;

    const contactPhone = phone || mobileNumber;
    const buildingInfo = houseBuilding || houseNumber;
    const postalCode = pincode || pinCode;
    const addrType = addressType || type || 'Home';

    if (!fullName || !contactPhone || !buildingInfo || !street || !city || !state || !postalCode) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: full name, mobile number, house/building, street, city, state, and PIN code.',
      });
    }

    // Check count of user's existing addresses
    const existingCount = await Address.countDocuments({ userId: req.user._id });
    const shouldBeDefault = existingCount === 0 || Boolean(isDefault);

    // If setting as default, unset default on other addresses of this user
    if (shouldBeDefault && existingCount > 0) {
      await Address.updateMany({ userId: req.user._id }, { isDefault: false });
    }

    const newAddress = await Address.create({
      userId: req.user._id, // Strictly bound to authenticated user
      fullName: fullName.trim(),
      phone: String(contactPhone).trim(),
      mobileNumber: String(contactPhone).trim(),
      houseBuilding: buildingInfo.trim(),
      houseNumber: buildingInfo.trim(),
      street: street.trim(),
      locality: locality ? locality.trim() : '',
      city: city.trim(),
      state: state.trim(),
      pincode: String(postalCode).trim(),
      pinCode: String(postalCode).trim(),
      landmark: landmark ? landmark.trim() : '',
      addressType: addrType,
      type: addrType,
      isDefault: shouldBeDefault,
    });

    await syncUserSavedAddresses(req.user._id);

    res.status(201).json({
      success: true,
      message: 'Address added successfully.',
      address: newAddress,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all delivery addresses belonging to the authenticated user
 * @route   GET /api/addresses
 * @access  Private (Authenticated User)
 */
const getAddresses = async (req, res, next) => {
  try {
    // Strictly scoped to authenticated user
    const addresses = await Address.find({ userId: req.user._id }).sort({ isDefault: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a specific delivery address by ID (with ownership verification)
 * @route   GET /api/addresses/:id
 * @access  Private (Authenticated User)
 */
const getAddressById = async (req, res, next) => {
  try {
    const address = await Address.findById(req.params.id);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    // Security check: User can only access their own address
    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to view this address.',
      });
    }

    res.status(200).json({
      success: true,
      address,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing delivery address (with ownership verification)
 * @route   PUT /api/addresses/:id
 * @access  Private (Authenticated User)
 */
const updateAddress = async (req, res, next) => {
  try {
    const address = await Address.findById(req.params.id);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    // Security check: User can only edit their own address
    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to modify this address.',
      });
    }

    const {
      fullName,
      phone,
      mobileNumber,
      houseBuilding,
      houseNumber,
      street,
      locality,
      city,
      state,
      pincode,
      pinCode,
      landmark,
      addressType,
      type,
      isDefault,
    } = req.body;

    if (fullName) address.fullName = fullName.trim();
    if (phone || mobileNumber) {
      const p = String(phone || mobileNumber).trim();
      address.phone = p;
      address.mobileNumber = p;
    }
    if (houseBuilding || houseNumber) {
      const h = (houseBuilding || houseNumber).trim();
      address.houseBuilding = h;
      address.houseNumber = h;
    }
    if (street) address.street = street.trim();
    if (locality !== undefined) address.locality = locality.trim();
    if (city) address.city = city.trim();
    if (state) address.state = state.trim();
    if (pincode || pinCode) {
      const pin = String(pincode || pinCode).trim();
      address.pincode = pin;
      address.pinCode = pin;
    }
    if (landmark !== undefined) address.landmark = landmark.trim();
    if (addressType || type) {
      const t = addressType || type;
      address.addressType = t;
      address.type = t;
    }

    // Handle isDefault update
    if (isDefault !== undefined && Boolean(isDefault) !== address.isDefault) {
      if (isDefault) {
        await Address.updateMany({ userId: req.user._id, _id: { $ne: address._id } }, { isDefault: false });
        address.isDefault = true;
      } else {
        // Check if there are other addresses
        const otherAddress = await Address.findOne({ userId: req.user._id, _id: { $ne: address._id } });
        if (otherAddress) {
          otherAddress.isDefault = true;
          await otherAddress.save();
        }
        address.isDefault = false;
      }
    }

    const updatedAddress = await address.save();
    await syncUserSavedAddresses(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Address updated successfully.',
      address: updatedAddress,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a delivery address (with ownership verification)
 * @route   DELETE /api/addresses/:id
 * @access  Private (Authenticated User)
 */
const deleteAddress = async (req, res, next) => {
  try {
    const address = await Address.findById(req.params.id);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    // Security check: User can only delete their own address
    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to delete this address.',
      });
    }

    const wasDefault = address.isDefault;
    await Address.deleteOne({ _id: address._id });

    // If deleted address was default, promote the newest remaining address to default
    if (wasDefault) {
      const nextDefault = await Address.findOne({ userId: req.user._id }).sort({ createdAt: -1 });
      if (nextDefault) {
        nextDefault.isDefault = true;
        await nextDefault.save();
      }
    }

    await syncUserSavedAddresses(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Address deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Set an address as the default delivery address
 * @route   PATCH /api/addresses/:id/default
 * @access  Private (Authenticated User)
 */
const setDefaultAddress = async (req, res, next) => {
  try {
    const address = await Address.findById(req.params.id);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    // Security check: User can only set their own address as default
    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to modify this address.',
      });
    }

    // Unset default from all other addresses of this user
    await Address.updateMany({ userId: req.user._id, _id: { $ne: address._id } }, { isDefault: false });

    address.isDefault = true;
    const updated = await address.save();

    await syncUserSavedAddresses(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Default delivery address updated.',
      address: updated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addAddress,
  getAddresses,
  getAddressById,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
