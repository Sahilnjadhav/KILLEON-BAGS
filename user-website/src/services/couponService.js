/**
 * couponService — KILLEON BAGS Customer Website
 *
 * All coupon data is fetched from the backend API (MongoDB).
 * No hardcoded demo data. Static DEMO_COUPONS array has been removed.
 *
 * The validateAndApplyCoupon() method now calls the backend.
 * Caller must await the result.
 */

import { api, getGuestId } from './api';

export const couponService = {
  /**
   * Fetch all publicly available coupons with optional customer-specific status.
   * @returns {Promise<Array>}
   */
  async getAvailableCoupons() {
    try {
      const res = await api.coupons.getAll();
      const all = res.coupons || [];
      return all.filter((c) => {
        const isActive = c.active && c.status === 'active';
        const notExpired = !c.expiryDate || new Date(c.expiryDate) >= new Date();
        return isActive && notExpired;
      });
    } catch (err) {
      console.error('[couponService] Failed to load coupons:', err.message);
      return [];
    }
  },

  /**
   * Validate a coupon code against the backend.
   * Returns the same shape as the old local version for backward compatibility.
   *
   * @param {Object} params
   * @param {string} params.code
   * @param {number} params.subtotal
   * @param {Array}  params.items
   * @param {Array}  [params.alreadyUsedCodes]
   * @returns {Promise<{ isValid, code, discountAmount, discountType, discountValue, message, errorType? }>}
   */
  async validateAndApplyCoupon({ code, subtotal = 0, items = [], alreadyUsedCodes = [] }) {
    if (!code || !code.trim()) {
      return { isValid: false, errorType: 'EMPTY_CODE', message: 'Please enter a promo or coupon code.' };
    }

    const cleanCode = code.trim().toUpperCase();
    const categoryIds = items.map((i) => i.categoryId).filter(Boolean);

    try {
      const res = await api.coupons.validate(cleanCode, subtotal, categoryIds);

      if (res.valid) {
        return {
          isValid: true,
          code: res.coupon.code || cleanCode,
          discountAmount: res.coupon.discountAmount || 0,
          discountType: res.coupon.type || 'percentage',
          discountValue: res.coupon.discountValue || 0,
          message: res.message || `Coupon "${cleanCode}" applied!`,
          source: res.source,
        };
      }

      return {
        isValid: false,
        errorType: res.isAlreadyUsed ? 'ALREADY_USED' : 'INVALID',
        message: res.message || `Coupon "${cleanCode}" is not valid.`,
      };
    } catch (err) {
      const isAlreadyUsed = err.data?.isAlreadyUsed;
      return {
        isValid: false,
        errorType: isAlreadyUsed ? 'ALREADY_USED' : 'API_ERROR',
        message: err.message || 'Coupon validation failed.',
      };
    }
  },

  /**
   * Get a customer's specific status for one coupon code.
   * @param {string} code
   * @returns {Promise<Object>}
   */
  async getCouponStatus(code) {
    try {
      const res = await api.coupons.getStatus(code);
      return res;
    } catch {
      return null;
    }
  },
};

// Keep a named export for older import patterns
export default couponService;
