/**
 * Shared order pricing calculation utility for KILLEON BAGS
 * Calculates subtotal, shipping, discount, estimated taxes, and final payable amount.
 */

export function calculateOrderPricing({
  subtotal = 0,
  couponResult = null,
  freeShippingThreshold = 1999,
  flatShippingFee = 199,
  gstRate = 0.18, // 18% standard GST on bags (already included in retail price per Indian regulations)
}) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);

  // 1. Calculate Shipping Fee
  const shippingFee = safeSubtotal === 0 || safeSubtotal >= freeShippingThreshold ? 0 : flatShippingFee;

  // 2. Calculate Discount
  const discountAmount =
    couponResult && couponResult.isValid && couponResult.discountAmount
      ? Math.min(safeSubtotal, Math.max(0, couponResult.discountAmount))
      : 0;

  // 3. Subtotal after discount
  const discountedSubtotal = Math.max(0, safeSubtotal - discountAmount);

  // 4. Final Payable Amount (never negative)
  const finalTotal = discountedSubtotal + shippingFee;

  // 5. Embedded GST portion calculation (Retail prices in India are inclusive of GST)
  // GST component = Final Total - (Final Total / (1 + GST rate))
  const embeddedGst = Math.round(discountedSubtotal - discountedSubtotal / (1 + gstRate));

  return {
    subtotal: safeSubtotal,
    shippingFee,
    isFreeShipping: shippingFee === 0 && safeSubtotal > 0,
    amountNeededForFreeShipping: safeSubtotal < freeShippingThreshold ? freeShippingThreshold - safeSubtotal : 0,
    discountAmount,
    discountedSubtotal,
    embeddedGst,
    finalTotal,
    hasDiscount: discountAmount > 0,
    appliedCouponCode: couponResult?.isValid ? couponResult.code : null,
  };
}
