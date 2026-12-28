import api, { getToken } from './api';
import { storageService } from './storageService';
import { isValidPhone } from '../utils/validation';

const ADDRESS_STORAGE_KEY = 'user_addresses';

export const addressService = {
  /**
   * Fetch all saved addresses for the authenticated customer from backend API
   * Zero dummy addresses — returns empty array if unauthenticated or no addresses saved.
   */
  async getAddresses() {
    const token = getToken();
    if (!token) {
      storageService.remove(ADDRESS_STORAGE_KEY);
      return [];
    }

    try {
      const res = await api.addresses.getAll();
      if (res && Array.isArray(res.addresses)) {
        storageService.set(ADDRESS_STORAGE_KEY, res.addresses);
        return res.addresses;
      }
    } catch (err) {
      console.warn('[AddressService] Failed to fetch addresses from backend, checking local cache:', err.message);
      const cached = storageService.get(ADDRESS_STORAGE_KEY, null);
      if (Array.isArray(cached)) {
        return cached;
      }
    }

    return [];
  },

  /**
   * Get cached addresses synchronously (for immediate render)
   */
  getCachedAddresses() {
    const token = getToken();
    if (!token) return [];
    const list = storageService.get(ADDRESS_STORAGE_KEY, []);
    return Array.isArray(list) ? list : [];
  },

  /**
   * Get a single address by ID
   */
  async getAddressById(id) {
    try {
      const res = await api.addresses.getById(id);
      if (res && res.address) {
        return res.address;
      }
    } catch (err) {
      console.warn('[AddressService] getAddressById fallback:', err.message);
    }

    const cached = this.getCachedAddresses();
    return cached.find((a) => (a.id === id || a._id === id)) || null;
  },

  /**
   * Get user's default delivery address
   */
  async getDefaultAddress() {
    const addresses = await this.getAddresses();
    return addresses.find((addr) => addr.isDefault) || addresses[0] || null;
  },

  /**
   * Add a new address or update an existing address via backend API
   */
  async saveAddress(addressData) {
    const validation = this.validateAddress(addressData);
    if (!validation.isValid) {
      throw new Error(Object.values(validation.errors)[0] || 'Address validation failed.');
    }

    const targetId = addressData.id || addressData._id;
    const isEdit = Boolean(targetId);

    const payload = {
      fullName: addressData.fullName.trim(),
      phone: String(addressData.phone || addressData.mobileNumber || '').trim(),
      mobileNumber: String(addressData.phone || addressData.mobileNumber || '').trim(),
      houseBuilding: (addressData.houseBuilding || addressData.houseNumber || '').trim(),
      houseNumber: (addressData.houseBuilding || addressData.houseNumber || '').trim(),
      street: addressData.street.trim(),
      locality: (addressData.locality || '').trim(),
      city: addressData.city.trim(),
      state: addressData.state.trim(),
      pincode: String(addressData.pincode || addressData.pinCode || '').trim(),
      pinCode: String(addressData.pincode || addressData.pinCode || '').trim(),
      landmark: (addressData.landmark || '').trim(),
      addressType: addressData.addressType || addressData.type || 'Home',
      type: addressData.addressType || addressData.type || 'Home',
      isDefault: Boolean(addressData.isDefault),
    };

    let savedAddress;
    if (isEdit) {
      const res = await api.addresses.update(targetId, payload);
      savedAddress = res.address;
    } else {
      const res = await api.addresses.create(payload);
      savedAddress = res.address;
    }

    // Refresh cached list
    await this.getAddresses();
    return savedAddress;
  },

  /**
   * Delete an address by ID via backend API
   */
  async deleteAddress(id) {
    await api.addresses.delete(id);
    return await this.getAddresses();
  },

  /**
   * Set address as default via backend API
   */
  async setDefaultAddress(id) {
    await api.addresses.setDefault(id);
    return await this.getAddresses();
  },

  /**
   * Clear local address storage
   */
  clearCache() {
    storageService.remove(ADDRESS_STORAGE_KEY);
  },

  /**
   * Validate all required address fields
   */
  validateAddress(addr) {
    const errors = {};

    if (!addr.fullName || !addr.fullName.trim()) {
      errors.fullName = 'Full name is required.';
    } else if (addr.fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    }

    const rawPhone = addr.phone || addr.mobileNumber;
    const cleanPhone = rawPhone ? String(rawPhone).trim().replace(/\D/g, '') : '';
    if (!cleanPhone) {
      errors.phone = 'Mobile number is required.';
    } else if (!isValidPhone(cleanPhone)) {
      errors.phone = 'Please enter a valid 10-digit Indian mobile number.';
    }

    const rawPin = addr.pincode || addr.pinCode;
    const cleanPin = rawPin ? String(rawPin).trim().replace(/\D/g, '') : '';
    if (!cleanPin) {
      errors.pincode = 'PIN code is required.';
    } else if (cleanPin.length !== 6) {
      errors.pincode = 'PIN code must be exactly 6 digits.';
    }

    const house = addr.houseBuilding || addr.houseNumber;
    if (!house || !house.trim()) {
      errors.houseBuilding = 'Flat / House / Building details are required.';
    }

    if (!addr.street || !addr.street.trim()) {
      errors.street = 'Street / Road name is required.';
    }

    if (!addr.locality || !addr.locality.trim()) {
      errors.locality = 'Area / Locality is required.';
    }

    if (!addr.city || !addr.city.trim()) {
      errors.city = 'City is required.';
    }

    if (!addr.state || !addr.state.trim()) {
      errors.state = 'State is required.';
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    };
  },
};

export default addressService;
