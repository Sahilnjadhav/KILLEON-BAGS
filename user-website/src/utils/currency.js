/**
 * Utility functions for currency and price calculations
 */

export function formatINR(amount) {
  if (amount === undefined || amount === null || isNaN(amount)) {
    return '₹0';
  }

  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`;
  }
}

export function calculateDiscount(mrp, price) {
  if (!mrp || !price || mrp <= price) {
    return null;
  }
  const discount = Math.round(((mrp - price) / mrp) * 100);
  return `${discount}% OFF`;
}
