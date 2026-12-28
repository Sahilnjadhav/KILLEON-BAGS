import { Link } from 'react-router-dom';
import {
  Trash2,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  Truck,
  RotateCcw,
  Tag,
  Check,
  X,
  Copy,
} from 'lucide-react';
import { useState, useCallback, useEffect } from 'react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';
import { useCart } from '../context/CartContext';
import { formatINR } from '../utils/currency';
import { calculateOrderPricing } from '../utils/coupon';
import { useApp } from '../context/AppContext';
import { api, getGuestId } from '../services/api';

export default function CartPage() {
  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    clearCart,
    cartCount,
    cartSubtotal,
  } = useCart();

  // Fresh stock check against live AppContext catalog
  const { products: catalogProducts } = useApp();

  // ── Coupon state ──────────────────────────────────────────────────────���─────
  const ACTIVE_COUPON_KEY = 'killeon_active_coupon';
  const [couponInput, setCouponInput] = useState('');
  const [couponApplied, setCouponApplied] = useState(null); // { code, discountAmount, discountType, discountValue }
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [couponStatusBadge, setCouponStatusBadge] = useState('');

  const validateCodeWithBackend = useCallback(async (rawCode) => {
    const cleanCode = (rawCode || '').trim().toUpperCase();
    if (!cleanCode) { setCouponError('Please enter a coupon code.'); return; }

    setCouponLoading(true);
    setCouponError('');
    setCouponStatusBadge('');

    try {
      const res = await api.post('/coupons/validate', {
        code: cleanCode,
        subtotal: cartSubtotal,
        guestSessionId: getGuestId(),
        categoryIds: cartItems.map((i) => i.categoryId).filter(Boolean),
      });

      if (res.valid) {
        setCouponApplied({
          code: cleanCode,
          discountAmount: res.coupon.discountAmount,
          discountType: res.coupon.type,
          discountValue: res.coupon.discountValue,
          source: res.source,
        });
        sessionStorage.setItem(ACTIVE_COUPON_KEY, cleanCode);
        if (res.source === 'issued_coupon') {
          api.post('/coupons/apply', { code: cleanCode, guestSessionId: getGuestId() }).catch(() => {});
        }
        setCouponInput('');
      } else {
        sessionStorage.removeItem(ACTIVE_COUPON_KEY);
        setCouponApplied(null);
        setCouponStatusBadge(res.status || '');
        setCouponError(res.message || 'Invalid coupon.');
      }
    } catch (err) {
      sessionStorage.removeItem(ACTIVE_COUPON_KEY);
      setCouponApplied(null);
      setCouponStatusBadge(err.data?.status || '');
      setCouponError(err.message || 'Coupon validation failed. Please try again.');
    } finally {
      setCouponLoading(false);
    }
  }, [cartSubtotal, cartItems]);

  // Re-validate saved coupon against backend on cart load/refresh
  useEffect(() => {
    const saved = sessionStorage.getItem(ACTIVE_COUPON_KEY);
    if (saved && cartSubtotal > 0 && !couponApplied) {
      validateCodeWithBackend(saved);
    }
  }, [cartSubtotal]);

  const handleApplyCoupon = useCallback(async () => {
    if (couponApplied) { setCouponError('Remove the current coupon first.'); return; }
    await validateCodeWithBackend(couponInput);
  }, [couponInput, couponApplied, validateCodeWithBackend]);

  const handleRemoveCoupon = () => {
    sessionStorage.removeItem(ACTIVE_COUPON_KEY);
    setCouponApplied(null);
    setCouponInput('');
    setCouponError('');
    setCouponStatusBadge('');
  };

  // Build couponResult shape compatible with calculateOrderPricing
  const couponResult = couponApplied
    ? { isValid: true, code: couponApplied.code, discountAmount: couponApplied.discountAmount }
    : null;

  // Pricing calculation
  const pricing = calculateOrderPricing({
    subtotal: cartSubtotal,
    couponResult,
  });

  // Check if any cart item exceeds available stock for its specific variant
  const stockValidation = cartItems.map((item) => {
    const prod = catalogProducts.find((p) => p.id === item.id);
    let available = prod ? prod.stockQuantity : 0;

    if (prod && Array.isArray(prod.variants)) {
      const v = prod.variants.find(
        (varItem) =>
          (item.variantId && varItem.id === item.variantId) ||
          varItem.colorName?.toLowerCase() === (item.color || item.selectedColor)?.toLowerCase()
      );
      if (v && typeof v.stock === 'number') {
        available = v.stock;
      }
    }

    const isExceeded = item.quantity > available;
    const isOutOfStock = available === 0;
    return {
      itemId: item.id,
      cartKey: item.cartKey,
      variantId: item.variantId,
      selectedColor: item.color || item.selectedColor,
      available,
      isExceeded,
      isOutOfStock,
    };
  });

  const hasStockErrors = stockValidation.some((v) => v.isExceeded || v.isOutOfStock);

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Shopping Cart' }]} />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <SectionHeading
            subtitle="Review Your Gear"
            title={`Shopping Cart (${cartCount} ${cartCount === 1 ? 'item' : 'items'})`}
            description="Verify your selected quantities, color specifications, and order subtotal."
            className="mb-0"
          />

          {cartItems.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={clearCart}
              icon={Trash2}
            >
              Clear Cart
            </Button>
          )}
        </div>

        {cartItems.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="Your Shopping Cart is Empty"
            description="Looks like you haven't added any bags to your cart yet. Explore our executive briefcases, laptop backpacks, and travel duffels."
            actionText="Start Shopping"
            actionTo="/shop"
          />
        ) : (
          <div className="cart-grid">
            {/* Cart Items List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Overall Stock Warning Banner if any item has issue */}
              {hasStockErrors && (
                <div
                  style={{
                    backgroundColor: 'var(--color-error-bg)',
                    border: '1px solid var(--color-error-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '0.85rem 1rem',
                    color: 'var(--color-error)',
                    fontSize: '0.8125rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                  <span>
                    Some items in your cart exceed current available inventory. Please adjust quantities before proceeding.
                  </span>
                </div>
              )}

              {cartItems.map((item) => {
                const stockInfo = stockValidation.find(
                  (v) =>
                    (item.cartKey && v.cartKey === item.cartKey) ||
                    (v.itemId === item.id && (item.variantId ? v.variantId === item.variantId : v.selectedColor === (item.color || item.selectedColor)))
                ) || { available: item.stockQuantity || 10, isExceeded: false, isOutOfStock: false };

                const maxAllowed = stockInfo.available;
                const itemKey = item.cartKey || `${item.id}-${item.variantId || item.selectedColor}`;
                const hasDiscount = item.originalPrice && item.originalPrice > item.price;

                return (
                  <div
                    key={itemKey}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '1rem',
                      backgroundColor: 'var(--color-white)',
                      border: stockInfo.isExceeded || stockInfo.isOutOfStock
                        ? '1px solid var(--color-error)'
                        : '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '1.25rem',
                      alignItems: 'center',
                    }}
                  >
                    <Link to={`/product/${item.slug}`} style={{ flexShrink: 0 }}>
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        style={{
                          width: '88px',
                          height: '88px',
                          objectFit: 'cover',
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--color-cream-bg)',
                        }}
                      />
                    </Link>

                    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
                      <p style={{ fontSize: '0.75rem', color: 'var(--color-warm-accent)', fontWeight: 700, margin: 0, textTransform: 'uppercase' }}>
                        {item.brand}
                      </p>
                      <h3 style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)', margin: '2px 0 4px', lineHeight: 1.35 }}>
                        <Link to={`/product/${item.slug}`}>{item.name}</Link>
                      </h3>

                      <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', margin: '3px 0' }}>
                        <span>
                          Colour: <strong>{item.color || item.selectedColor}</strong>
                        </span>
                        {item.style && (
                          <span style={{ color: 'var(--color-text-muted)' }}>
                            • Style: {item.style}
                          </span>
                        )}
                        {item.sku && (
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
                            [{item.sku}]
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
                          {formatINR(item.price)}
                        </span>
                        {hasDiscount && (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', textDecoration: 'line-through' }}>
                            {formatINR(item.originalPrice)}
                          </span>
                        )}
                        {item.discountPercentage > 0 && (
                          <span style={{ fontSize: '0.6875rem', fontWeight: 700, color: 'var(--color-success)', backgroundColor: 'var(--color-success-bg)', padding: '1px 5px', borderRadius: '3px' }}>
                            {item.discountPercentage}% OFF
                          </span>
                        )}
                      </div>

                      {/* Stock Warnings */}
                      {stockInfo.isOutOfStock ? (
                        <span style={{ display: 'inline-block', color: 'var(--color-error)', fontSize: '0.75rem', fontWeight: 700, marginTop: '4px' }}>
                          Out of Stock - Please remove to proceed
                        </span>
                      ) : stockInfo.isExceeded ? (
                        <span style={{ display: 'inline-block', color: 'var(--color-warning)', fontSize: '0.75rem', fontWeight: 600, marginTop: '4px' }}>
                          Only {maxAllowed} available (Adjusted)
                        </span>
                      ) : maxAllowed <= 5 ? (
                        <span style={{ display: 'inline-block', color: 'var(--color-warning)', fontSize: '0.75rem', marginTop: '4px' }}>
                          Only {maxAllowed} units left in stock
                        </span>
                      ) : null}
                    </div>

                    {/* Quantity Controller & Price Total */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.65rem', marginLeft: 'auto' }}>
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          border: '1px solid var(--color-border)',
                          borderRadius: 'var(--radius-xs)',
                          backgroundColor: 'var(--color-cream-surface)',
                          height: '36px',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.cartKey || item.id, item.quantity - 1, item.variantId || item.selectedColor, maxAllowed)}
                          style={{ padding: '0 0.75rem', height: '100%', fontWeight: 'bold' }}
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          -
                        </button>
                        <span style={{ minWidth: '32px', textAlign: 'center', fontSize: '0.875rem', fontWeight: 700 }}>
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.cartKey || item.id, item.quantity + 1, item.variantId || item.selectedColor, maxAllowed)}
                          disabled={item.quantity >= maxAllowed || stockInfo.isOutOfStock}
                          style={{
                            padding: '0 0.75rem',
                            height: '100%',
                            fontWeight: 'bold',
                            opacity: item.quantity >= maxAllowed || stockInfo.isOutOfStock ? 0.4 : 1,
                            cursor: item.quantity >= maxAllowed || stockInfo.isOutOfStock ? 'not-allowed' : 'pointer',
                          }}
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          +
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
                          {formatINR(item.price * item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.cartKey || item.id, item.variantId || item.selectedColor)}
                          style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '2px', cursor: 'pointer', background: 'none', border: 'none' }}
                          aria-label={`Remove ${item.name} from cart`}
                        >
                          <Trash2 size={13} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div style={{ marginTop: '0.5rem' }}>
                <Link
                  to="/shop"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    color: 'var(--color-warm-accent)',
                  }}
                >
                  <ArrowLeft size={16} />
                  <span>Continue Shopping for More Bags</span>
                </Link>
              </div>
            </div>

            {/* Cart Summary & Checkout Action */}
            <div
              style={{
                backgroundColor: 'var(--color-white)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                padding: '1.75rem',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', marginBottom: '1.25rem' }}>
                Order Summary
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.875rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>Items Subtotal</span>
                  <span style={{ fontWeight: 600 }}>{formatINR(pricing.subtotal)}</span>
                </div>

                {/* Coupon section */}
                <div style={{ borderTop: '1px dashed var(--color-border)', paddingTop: '0.75rem' }}>
                  {couponApplied ? (
                    <div style={{ backgroundColor: 'var(--color-success-bg)', border: '1px solid var(--color-success-border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Check size={15} color="var(--color-success)" />
                        <div>
                          <span style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-success)', display: 'block' }}>{couponApplied.code}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>Saving {formatINR(couponApplied.discountAmount)}</span>
                        </div>
                      </div>
                      <button type="button" onClick={handleRemoveCoupon} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.75rem' }}>
                        <X size={13} /> Remove
                      </button>
                    </div>
                  ) : (
                    <div>
                      <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '0.5rem' }}>
                        <Tag size={14} color="var(--color-warm-accent)" /> Apply Coupon
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(''); }}
                          onKeyDown={(e) => e.key === 'Enter' && handleApplyCoupon()}
                          placeholder="Enter coupon code"
                          style={{ flex: 1, padding: '0.5rem 0.75rem', border: `1px solid ${couponError ? 'var(--color-error)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-xs)', fontSize: '0.8125rem', outline: 'none', textTransform: 'uppercase' }}
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={couponLoading}
                          style={{ padding: '0.5rem 0.875rem', borderRadius: 'var(--radius-xs)', border: 'none', backgroundColor: 'var(--color-primary-chocolate)', color: '#fff', fontSize: '0.8125rem', fontWeight: 700, cursor: couponLoading ? 'wait' : 'pointer', opacity: couponLoading ? 0.7 : 1, whiteSpace: 'nowrap' }}
                        >
                          {couponLoading ? '…' : 'Apply'}
                        </button>
                      </div>
                      {couponError && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--color-error)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                          <AlertTriangle size={12} />
                          {couponStatusBadge && (
                            <span style={{ fontWeight: 800, background: '#FEE2E2', padding: '1px 6px', borderRadius: '4px', fontSize: '10px', textTransform: 'uppercase' }}>
                              {couponStatusBadge.replace('_', ' ')}
                            </span>
                          )}
                          <span>{couponError}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--color-text-secondary)' }}>Shipping Delivery</span>
                  <span style={{ fontWeight: 600, color: pricing.shippingFee === 0 ? 'var(--color-success)' : 'inherit' }}>
                    {pricing.shippingFee === 0 ? 'FREE' : formatINR(pricing.shippingFee)}
                  </span>
                </div>

                {!pricing.isFreeShipping && pricing.amountNeededForFreeShipping > 0 && (
                  <div
                    style={{
                      backgroundColor: 'var(--color-cream-surface)',
                      padding: '0.5rem 0.75rem',
                      borderRadius: 'var(--radius-xs)',
                      fontSize: '0.75rem',
                      color: 'var(--color-warm-accent)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Truck size={14} />
                    <span>Add {formatINR(pricing.amountNeededForFreeShipping)} more to qualify for Free Shipping!</span>
                  </div>
                )}

                {pricing.hasDiscount && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-success)', fontWeight: 600 }}>
                    <span>Coupon Discount ({couponApplied?.code})</span>
                    <span>−{formatINR(pricing.discountAmount)}</span>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  <span>Taxes (Estimated 18% GST)</span>
                  <span>Included in Price ({formatINR(pricing.embeddedGst)})</span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--color-border)',
                    paddingTop: '0.85rem',
                    fontSize: '1.2rem',
                    fontWeight: 800,
                    color: 'var(--color-primary-chocolate)',
                  }}
                >
                  <span>Payable Total</span>
                  <span>{formatINR(pricing.finalTotal)}</span>
                </div>
              </div>

              {/* Checkout Button */}
              <div style={{ marginTop: '1.5rem' }}>
                <Button
                  to={couponApplied ? `/checkout?coupon=${encodeURIComponent(couponApplied.code)}` : '/checkout'}
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={hasStockErrors}
                  icon={ArrowRight}
                >
                  Proceed to Checkout
                </Button>
                {hasStockErrors && (
                  <p style={{ fontSize: '0.75rem', color: 'var(--color-error)', textAlign: 'center', marginTop: '0.5rem' }}>
                    Please resolve out-of-stock items before checking out.
                  </p>
                )}
              </div>

              {/* Trust Features */}
              <div
                style={{
                  marginTop: '1.5rem',
                  paddingTop: '1.25rem',
                  borderTop: '1px solid var(--color-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  fontSize: '0.75rem',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={14} color="var(--color-success)" />
                  <span>256-Bit SSL Encrypted Safe Checkout</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <RotateCcw size={14} color="var(--color-warm-accent)" />
                  <span>7-Day Return and Exchange Window</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
