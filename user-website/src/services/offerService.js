/**
 * offerService — KILLEON BAGS Customer Website
 *
 * All offer/coupon data is fetched from MongoDB via the backend API.
 * The old DEMO_QR_OFFERS hardcoded array has been removed.
 *
 * Legacy OfferLandingPage (/offers/:offerId) uses these methods for
 * backward compatibility, but the primary path is now the QR claim page
 * (/offer/claim/:token) which calls the backend directly.
 */

import { api } from './api';

export const offerService = {
  /**
   * Fetch all publicly active admin-managed coupons as "offers".
   * @returns {Promise<Array>}
   */
  async getAllOffers() {
    try {
      const res = await api.get('/coupons', { includeAll: 'true' });
      const coupons = res.coupons || [];
      // Map to the offer shape OfferLandingPage expects
      return coupons.map((c) => ({
        id: c._id || c.id,
        _id: c._id,
        title: c.description || c.code,
        badge: c.type === 'percentage' ? `${c.discountValue}% OFF` : c.type === 'fixed' ? `₹${c.discountValue} OFF` : 'Free Shipping',
        description: c.description || '',
        discount: c.type === 'percentage' ? `${c.discountValue}% OFF` : c.type === 'fixed' ? `₹${c.discountValue} OFF` : 'Free Shipping',
        couponCode: c.code,
        code: c.code,
        minOrderValue: c.minOrderValue || c.minOrder || 0,
        maxDiscount: c.maxDiscountAmount || 0,
        validFrom: c.startDate ? new Date(c.startDate).toISOString().split('T')[0] : null,
        validUntil: c.expiryDate ? new Date(c.expiryDate).toISOString().split('T')[0] : null,
        maxClaims: c.perCustomerLimit || 1,
        terms: c.eligibleCategoryIds?.length
          ? [`Applicable to ${c.eligibleCategoryIds.length} selected category(ies).`]
          : ['Valid on all KILLEON products.'],
        type: c.type,
        status: c.status,
        active: c.active,
        // Customer-specific status attached by backend when user is identified
        customerStatus: c.customerStatus || null,
      }));
    } catch (err) {
      console.error('[offerService] Failed to load offers:', err.message);
      return [];
    }
  },

  /**
   * Fetch a single offer by its MongoDB _id or code.
   * @param {string} offerId
   * @returns {Promise<Object|null>}
   */
  async getOfferById(offerId) {
    if (!offerId) return null;
    try {
      // Try fetching all and finding by id/code
      const all = await this.getAllOffers();
      return all.find((o) => o.id === offerId || o.code === offerId.toUpperCase()) || null;
    } catch {
      return null;
    }
  },

  /**
   * Get display status for an offer based on dates.
   */
  getOfferStatus(offer) {
    if (!offer) return 'unknown';
    const today = new Date().toISOString().split('T')[0];
    if (offer.validUntil && offer.validUntil < today) return 'expired';
    if (offer.validFrom && offer.validFrom > today) return 'upcoming';
    if (!offer.active || offer.status !== 'active') return 'inactive';
    return 'active';
  },

  /**
   * Claim offer — delegates to backend QR/coupon system.
   * For the legacy OfferLandingPage only.
   * @param {string} offerId  — the coupon's _id or code
   * @returns {Promise<Object>}
   */
  async claimOffer(offerId) {
    const offer = await this.getOfferById(offerId);
    if (!offer) {
      return { success: false, errorType: 'NOT_FOUND', message: 'Offer not found.' };
    }

    const status = this.getOfferStatus(offer);
    if (status === 'expired') {
      return { success: false, errorType: 'EXPIRED', message: 'This offer has expired.' };
    }
    if (status === 'upcoming') {
      return { success: false, errorType: 'UPCOMING', message: `This offer starts on ${offer.validFrom}.` };
    }

    // For admin coupons the code is public — just return it
    return {
      success: true,
      couponCode: offer.couponCode || offer.code,
      message: 'Your coupon code is ready.',
    };
  },

  /**
   * Legacy stub — previously read from localStorage.
   * Now returns null since tracking is done server-side.
   */
  getClaimRecord() {
    return null;
  },
};

export default offerService;
