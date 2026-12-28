import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  Tag,
  Truck,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Plus,
  Edit2,
  Check,
  AlertTriangle,
  X,
  CreditCard,
  Banknote,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/currency';
import { calculateOrderPricing } from '../utils/coupon';
import { addressService } from '../services/addressService';
import { orderService } from '../services/orderService';
import api, { getGuestId } from '../services/api';

/* ─── Indian States ─────────────────────────────────────────────── */
const INDIAN_STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh',
  'Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka',
  'Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram',
  'Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana',
  'Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
  'Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu',
  'Delhi','Lakshadweep','Puducherry','Ladakh','Jammu and Kashmir',
];

const EMPTY_FORM = {
  fullName: '', phone: '', pincode: '', houseBuilding: '',
  street: '', locality: '', city: '', state: '', landmark: '', isDefault: false,
};

/* ─── Payment methods ───────────────────────────────────────────── */
const PAYMENT_METHODS = [
  { id: 'cod', label: 'Cash on Delivery', sublabel: 'Pay when your order arrives at your door.', icon: Banknote },
  { id: 'upi_sim', label: 'UPI / Net Banking', sublabel: 'Fast and secure digital payment.', icon: CreditCard },
  { id: 'card_sim', label: 'Credit / Debit Cards', sublabel: 'Visa, Mastercard, RuPay, and American Express accepted.', icon: CreditCard },
];

/* ─── Address Form ──────────────────────────────────────────────── */
function AddressForm({ initial = EMPTY_FORM, onSave, onCancel }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const { isValid, errors: errs } = addressService.validateAddress(form);
    if (!isValid) { setErrors(errs); return; }
    onSave(form);
  };

  const field = (label, key, type = 'text', opts = {}) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
        {label}{opts.required !== false && <span style={{ color: 'var(--color-error)' }}> *</span>}
      </label>
      <input
        type={type}
        value={form[key]}
        onChange={set(key)}
        placeholder={opts.placeholder || ''}
        maxLength={opts.maxLength}
        style={{
          padding: '0.6rem 0.875rem',
          border: `1px solid ${errors[key] ? 'var(--color-error)' : 'var(--color-border)'}`,
          borderRadius: 'var(--radius-sm)',
          fontSize: '0.875rem',
          backgroundColor: 'var(--color-white)',
          color: 'var(--color-text-primary)',
          outline: 'none',
        }}
      />
      {errors[key] && <span style={{ fontSize: '0.75rem', color: 'var(--color-error)' }}>{errors[key]}</span>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {field('Full Name', 'fullName', 'text', { placeholder: 'e.g. Your Full Name' })}
        {field('Mobile Number', 'phone', 'tel', { placeholder: '10-digit Indian mobile', maxLength: 10 })}
      </div>
      {field('PIN Code', 'pincode', 'text', { placeholder: '6-digit PIN', maxLength: 6 })}
      {field('Flat / House / Building', 'houseBuilding', 'text', { placeholder: 'Flat 402, Royal Palms Apartments' })}
      {field('Street / Road', 'street', 'text', { placeholder: 'MG Road, Off Brigade Junction' })}
      {field('Area / Locality', 'locality', 'text', { placeholder: 'Ashok Nagar' })}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {field('City', 'city', 'text', { placeholder: 'Bengaluru' })}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
            State <span style={{ color: 'var(--color-error)' }}>*</span>
          </label>
          <select
            value={form.state}
            onChange={set('state')}
            style={{
              padding: '0.6rem 0.875rem',
              border: `1px solid ${errors.state ? 'var(--color-error)' : 'var(--color-border)'}`,
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.875rem',
              backgroundColor: 'var(--color-white)',
              color: form.state ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
            }}
          >
            <option value="">Select State</option>
            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {errors.state && <span style={{ fontSize: '0.75rem', color: 'var(--color-error)' }}>{errors.state}</span>}
        </div>
      </div>
      {field('Landmark (Optional)', 'landmark', 'text', { placeholder: 'Opposite Metro Station', required: false })}
      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem', cursor: 'pointer' }}>
        <input type="checkbox" checked={form.isDefault} onChange={set('isDefault')} />
        Set as default delivery address
      </label>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', paddingTop: '0.5rem' }}>
        <Button variant="secondary" size="sm" onClick={onCancel} type="button">Cancel</Button>
        <Button variant="primary" size="sm" type="submit">Save Address</Button>
      </div>
    </form>
  );
}

/* ─── Main CheckoutPage ─────────────────────────────────────────── */
export default function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isBuyNow = searchParams.get('buyNow') === 'true';

  const { cartItems, buyNowItem, clearCart, clearBuyNowItem } = useCart();
  const { user } = useAuth();

  // Items to checkout
  const checkoutItems = useMemo(
    () => (isBuyNow && buyNowItem ? [buyNowItem] : cartItems),
    [isBuyNow, buyNowItem, cartItems]
  );

  // Subtotal
  const subtotal = useMemo(
    () => checkoutItems.reduce((sum, i) => sum + i.price * (i.quantity || 1), 0),
    [checkoutItems]
  );

  /* ── Addresses ── */
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);

  useEffect(() => {
    let isMounted = true;
    addressService.getAddresses()
      .then((list) => {
        if (!isMounted) return;
        setAddresses(list || []);
        if (list && list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId((curr) => curr || def.id);
        }
      })
      .catch((err) => {
        console.error('[CheckoutPage] Error loading addresses:', err);
      });
    return () => { isMounted = false; };
  }, [user]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || addresses[0] || null;

  const handleSaveAddress = async (formData) => {
    try {
      const saved = await addressService.saveAddress(editingAddress ? { ...formData, id: editingAddress.id } : formData);
      const updated = await addressService.getAddresses();
      setAddresses(updated);
      if (!selectedAddressId || formData.isDefault) setSelectedAddressId(saved?.id || (updated[0]?.id));
      setShowAddressModal(false);
      setEditingAddress(null);
    } catch (err) {
      console.error('[CheckoutPage] Error saving address:', err);
      alert(err.message || 'Failed to save address');
    }
  };

  const handleEditAddress = (addr) => {
    setEditingAddress(addr);
    setShowAddressModal(true);
  };

  /* ── Items summary toggle ── */
  const [showItems, setShowItems] = useState(true);

  /* ── Coupon ── */
  const ACTIVE_COUPON_KEY = 'killeon_active_coupon';
  const [couponInput, setCouponInput] = useState('');
  const [couponResult, setCouponResult] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponStatusBadge, setCouponStatusBadge] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [liveCoupons, setLiveCoupons] = useState([]);

  // Fetch live coupons with customer status from backend
  useEffect(() => {
    api.coupons.getAll()
      .then((res) => setLiveCoupons(res.coupons || []))
      .catch(() => {});
  }, [user]);

  const validateAndApplyCode = useCallback(async (rawCode) => {
    const cleanCode = (rawCode || '').trim().toUpperCase();
    if (!cleanCode) { setCouponError('Please enter a promo code.'); return; }
    setCouponLoading(true);
    setCouponError('');
    setCouponStatusBadge('');
    try {
      const res = await api.post('/coupons/validate', {
        code: cleanCode,
        subtotal,
        guestSessionId: getGuestId(),
        categoryIds: checkoutItems.map((i) => i.categoryId).filter(Boolean),
      });
      if (res.valid) {
        setCouponResult({ isValid: true, code: cleanCode, discountAmount: res.coupon.discountAmount, discountType: res.coupon.type });
        sessionStorage.setItem(ACTIVE_COUPON_KEY, cleanCode);
        setCouponError('');
      } else {
        setCouponResult(null);
        sessionStorage.removeItem(ACTIVE_COUPON_KEY);
        setCouponStatusBadge(res.status || '');
        setCouponError(res.message || 'Invalid coupon.');
      }
    } catch (err) {
      setCouponResult(null);
      sessionStorage.removeItem(ACTIVE_COUPON_KEY);
      setCouponStatusBadge(err.data?.status || '');
      setCouponError(err.message || 'Coupon validation failed.');
    } finally {
      setCouponLoading(false);
    }
  }, [subtotal, checkoutItems]);

  // Pre-fill and auto-validate coupon from cart page URL param or sessionStorage
  useEffect(() => {
    const prefilledCode = searchParams.get('coupon') || sessionStorage.getItem(ACTIVE_COUPON_KEY);
    if (prefilledCode && subtotal > 0 && !couponResult) {
      setCouponInput(prefilledCode.toUpperCase());
      validateAndApplyCode(prefilledCode);
    }
  }, [searchParams, subtotal]);

  const handleApplyCoupon = useCallback(async () => {
    if (couponLoading) return;
    await validateAndApplyCode(couponInput);
  }, [couponInput, couponLoading, validateAndApplyCode]);

  const handleRemoveCoupon = () => {
    sessionStorage.removeItem(ACTIVE_COUPON_KEY);
    setCouponResult(null);
    setCouponInput('');
    setCouponError('');
    setCouponStatusBadge('');
  };

  /* ── Pricing ── */
  const pricing = useMemo(
    () => calculateOrderPricing({ subtotal, couponResult }),
    [subtotal, couponResult]
  );

  /* ── Payment ── */
  const [paymentMethod, setPaymentMethod] = useState('cod');

  /* ── Place Order ── */
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [submitted, setSubmitted] = useState(false); // duplicate guard

  const handlePlaceOrder = async () => {
    if (submitted || placing) return;
    if (!selectedAddress) { setPlaceError('Please select a delivery address.'); return; }
    if (checkoutItems.length === 0) { setPlaceError('Your cart is empty.'); return; }

    setPlacing(true);
    setPlaceError('');

    try {
      const methodLabel = PAYMENT_METHODS.find((m) => m.id === paymentMethod)?.label || paymentMethod;
      const order = await orderService.createOrder({
        items: checkoutItems,
        shippingAddress: selectedAddress,
        paymentMethod: methodLabel,
        pricing,
        notes: '',
        couponCode: couponResult?.isValid ? couponResult.code : undefined,
        customerEmail: user?.email || '',
        customerName: user?.name || selectedAddress.fullName,
        customerPhone: user?.phone || selectedAddress.phone,
      });

      setSubmitted(true);
      sessionStorage.removeItem(ACTIVE_COUPON_KEY);

      // Clear only the relevant cart items
      if (isBuyNow) {
        clearBuyNowItem();
      } else {
        clearCart();
      }

      navigate(`/order-confirmation/${order.id}`);
    } catch (err) {
      if (err.data?.isAlreadyUsed || err.data?.isCampaignRestricted || err.data?.status) {
        setCouponResult(null);
        sessionStorage.removeItem(ACTIVE_COUPON_KEY);
        setCouponStatusBadge(err.data?.status || '');
        setCouponError(err.message || 'Coupon is no longer valid.');
      }
      setPlaceError(err.message || 'Failed to place order. Please try again.');
    } finally {
      setPlacing(false);
    }
  };

  /* ── Empty guard ── */
  if (checkoutItems.length === 0 && !submitted) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '3rem 1.25rem', textAlign: 'center' }}>
          <h1 style={{ color: 'var(--color-primary-chocolate)', marginBottom: '1rem' }}>Nothing to Checkout</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '2rem' }}>Add some bags to your cart first.</p>
          <Button to="/shop" variant="primary">Browse Bags</Button>
        </div>
      </PageContainer>
    );
  }

  const sectionCard = { backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' };

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Cart', to: '/cart' }, { label: 'Checkout' }]} />

        <h1 style={{ fontSize: '1.75rem', color: 'var(--color-primary-chocolate)', margin: '1.25rem 0 1.75rem' }}>
          Secure Checkout
        </h1>

        <div className="checkout-grid">

          {/* ── Left column ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            {/* ── Delivery Address ── */}
            <div style={sectionCard}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={18} /> Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() => { setEditingAddress(null); setShowAddressModal(true); }}
                  style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-warm-accent)', display: 'flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  <Plus size={14} /> Add New
                </button>
              </div>

              {addresses.length === 0 ? (
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>No saved addresses. Add one above.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {addresses.map((addr) => {
                    const isSelected = addr.id === selectedAddressId;
                    return (
                      <div
                        key={addr.id}
                        onClick={() => setSelectedAddressId(addr.id)}
                        style={{
                          border: `2px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                          borderRadius: 'var(--radius-md)',
                          padding: '1rem 1.125rem',
                          cursor: 'pointer',
                          backgroundColor: isSelected ? 'var(--color-warm-accent-light)' : 'var(--color-cream-surface)',
                          transition: 'border-color 0.2s, background-color 0.2s',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '0.875rem',
                        }}
                      >
                        {/* Radio circle */}
                        <div style={{
                          width: '18px', height: '18px', borderRadius: '50%', flexShrink: 0, marginTop: '2px',
                          border: `2px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                          backgroundColor: isSelected ? 'var(--color-warm-accent)' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {isSelected && <Check size={10} color="#fff" strokeWidth={3} />}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-text-primary)', margin: '0 0 2px' }}>
                            {addr.fullName}
                            {addr.isDefault && (
                              <span style={{ marginLeft: '8px', fontSize: '0.7rem', fontWeight: 700, backgroundColor: 'var(--color-warm-accent)', color: '#fff', padding: '1px 7px', borderRadius: 'var(--radius-full)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Default</span>
                            )}
                          </p>
                          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '0 0 2px', lineHeight: 1.5 }}>
                            {addr.houseBuilding}, {addr.street}
                          </p>
                          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '0 0 2px' }}>
                            {addr.locality}, {addr.city} – {addr.pincode}, {addr.state}
                          </p>
                          {addr.landmark && <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0 }}>Near: {addr.landmark}</p>}
                          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
                            Mobile: {addr.phone}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleEditAddress(addr); }}
                          style={{ flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-warm-accent)', padding: '4px' }}
                          aria-label="Edit address"
                        >
                          <Edit2 size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ── Order Items ── */}
            <div style={sectionCard}>
              <button
                type="button"
                onClick={() => setShowItems((v) => !v)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'none', border: 'none', cursor: 'pointer', marginBottom: showItems ? '1.25rem' : 0 }}
              >
                <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', margin: 0 }}>
                  Order Items ({checkoutItems.length})
                </h2>
                {showItems ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>

              {showItems && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                  {checkoutItems.map((item) => (
                    <div key={`${item.id}-${item.selectedColor}`} style={{ display: 'flex', gap: '0.875rem', alignItems: 'center' }}>
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-cream-bg)', flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '0.75rem', color: 'var(--color-warm-accent)', fontWeight: 700, margin: 0, textTransform: 'uppercase' }}>{item.brand}</p>
                        <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)', margin: '2px 0', lineHeight: 1.35 }}>{item.name}</p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                          Colour: <strong>{item.color || item.selectedColor}</strong>
                          {item.style && <span> • Style: {item.style}</span>}
                          {item.sku && <span> • SKU: {item.sku}</span>}
                          &nbsp;|&nbsp; Qty: {item.quantity}
                        </p>
                      </div>
                      <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-primary-chocolate)', whiteSpace: 'nowrap' }}>
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ── Coupon ── */}
            <div style={sectionCard}>
              <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Tag size={18} /> Promo / Coupon Code
              </h2>

              {couponResult?.isValid ? (
                <div style={{ backgroundColor: 'var(--color-success-bg)', border: '1px solid var(--color-success-border)', borderRadius: 'var(--radius-md)', padding: '0.875rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Check size={16} color="var(--color-success)" />
                    <div>
                      <p style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-success)', margin: 0 }}>{couponResult.code} Applied!</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: '2px 0 0' }}>You save {formatINR(couponResult.discountAmount)}</p>
                    </div>
                  </div>
                  <button type="button" onClick={handleRemoveCoupon} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}>
                    <X size={14} /> Remove
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', gap: '0.625rem' }}>
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(''); }}
                      onKeyDown={(e) => e.key === 'Enter' && handleApplyCoupon()}
                      placeholder="Enter coupon code (e.g. KILLEON10)"
                      style={{
                        flex: 1,
                        padding: '0.6rem 0.875rem',
                        border: `1px solid ${couponError ? 'var(--color-error)' : 'var(--color-border)'}`,
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.875rem',
                        fontFamily: 'monospace',
                        letterSpacing: '0.05em',
                        backgroundColor: 'var(--color-white)',
                        textTransform: 'uppercase',
                      }}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleApplyCoupon}
                      isLoading={couponLoading}
                      disabled={couponLoading || !couponInput.trim()}
                    >
                      Apply
                    </Button>
                  </div>
                  {couponError && (
                    <p style={{ fontSize: '0.8125rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                      <AlertTriangle size={14} />
                      {couponStatusBadge && (
                        <span style={{ fontWeight: 800, background: '#FEE2E2', padding: '1px 6px', borderRadius: '4px', fontSize: '10px', textTransform: 'uppercase' }}>
                          {couponStatusBadge.replace('_', ' ')}
                        </span>
                      )}
                      <span>{couponError}</span>
                    </p>
                  )}
                  {liveCoupons.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '0.625rem', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Available Offers:</span>
                      {liveCoupons.slice(0, 5).map((c) => {
                        const csStatus = c.customerStatus?.status || 'AVAILABLE';
                        const disabled = ['USED', 'ALREADY_USED', 'EXPIRED', 'INACTIVE', 'CAMPAIGN_RESTRICTED', 'GLOBAL_LIMIT_REACHED'].includes(csStatus);
                        return (
                          <button
                            key={c._id || c.code}
                            type="button"
                            disabled={disabled}
                            onClick={() => { setCouponInput(c.code); validateAndApplyCode(c.code); }}
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 'var(--radius-full)',
                              border: '1px dashed var(--color-warm-accent)',
                              backgroundColor: disabled ? '#F3F4F6' : 'var(--color-cream-surface)',
                              color: disabled ? '#9CA3AF' : 'var(--color-primary-chocolate)',
                              cursor: disabled ? 'not-allowed' : 'pointer',
                              textDecoration: disabled ? 'line-through' : 'none',
                            }}
                            title={disabled ? `Status: ${csStatus.replace('_', ' ')}` : `Apply ${c.code}`}
                          >
                            {c.code} {disabled ? `(${csStatus.replace('_', ' ')})` : ''}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ── Payment Method ── */}
            <div style={sectionCard}>
              <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CreditCard size={18} /> Payment Method
              </h2>

              {/* Demo disclaimer */}
              <div style={{ backgroundColor: 'var(--color-warning-bg)', border: '1px solid #f4c97a', borderRadius: 'var(--radius-sm)', padding: '0.625rem 0.875rem', marginBottom: '1rem', fontSize: '0.75rem', color: 'var(--color-warning)', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span><strong>Demo mode:</strong> This is a simulated checkout. No real payment, card details, UPI PIN or bank credentials are collected or processed.</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
                {PAYMENT_METHODS.map((pm) => {
                  const PmIcon = pm.icon;
                  const isSelected = paymentMethod === pm.id;
                  return (
                    <div
                      key={pm.id}
                      onClick={() => setPaymentMethod(pm.id)}
                      style={{
                        border: `2px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                        borderRadius: 'var(--radius-md)',
                        padding: '0.875rem 1rem',
                        cursor: 'pointer',
                        backgroundColor: isSelected ? 'var(--color-warm-accent-light)' : 'var(--color-cream-surface)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.875rem',
                        transition: 'border-color 0.2s, background-color 0.2s',
                      }}
                    >
                      <div style={{
                        width: '18px', height: '18px', borderRadius: '50%', flexShrink: 0,
                        border: `2px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                        backgroundColor: isSelected ? 'var(--color-warm-accent)' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {isSelected && <Check size={10} color="#fff" strokeWidth={3} />}
                      </div>
                      <PmIcon size={18} color="var(--color-warm-accent)" style={{ flexShrink: 0 }} />
                      <div>
                        <p style={{ fontWeight: 700, fontSize: '0.9rem', margin: 0, color: 'var(--color-text-primary)' }}>{pm.label}</p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>{pm.sublabel}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* ── Right column — Order Summary ── */}
          <div style={{ position: 'sticky', top: '100px', ...sectionCard }}>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1.25rem' }}>
              Price Breakdown
            </h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-secondary)' }}>Items Subtotal ({checkoutItems.length})</span>
                <span style={{ fontWeight: 600 }}>{formatINR(pricing.subtotal)}</span>
              </div>

              {pricing.hasDiscount && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-success)' }}>
                  <span>Coupon Discount ({couponResult?.code})</span>
                  <span style={{ fontWeight: 700 }}>- {formatINR(pricing.discountAmount)}</span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--color-text-secondary)' }}>
                  <Truck size={13} /> Shipping
                </span>
                <span style={{ fontWeight: 600, color: pricing.shippingFee === 0 ? 'var(--color-success)' : 'inherit' }}>
                  {pricing.shippingFee === 0 ? 'FREE' : formatINR(pricing.shippingFee)}
                </span>
              </div>

              {!pricing.isFreeShipping && pricing.amountNeededForFreeShipping > 0 && (
                <p style={{ fontSize: '0.75rem', color: 'var(--color-warm-accent)', backgroundColor: 'var(--color-cream-surface)', padding: '5px 8px', borderRadius: 'var(--radius-xs)', margin: '0' }}>
                  Add {formatINR(pricing.amountNeededForFreeShipping)} more for free shipping
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                <span>GST (18%, included)</span>
                <span>{formatINR(pricing.embeddedGst)}</span>
              </div>

              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.875rem', display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-primary-chocolate)' }}>
                <span>Payable Total</span>
                <span>{formatINR(pricing.finalTotal)}</span>
              </div>
            </div>

            {placeError && (
              <div style={{ marginTop: '1rem', backgroundColor: 'var(--color-error-bg)', border: '1px solid var(--color-error-border)', borderRadius: 'var(--radius-sm)', padding: '0.625rem 0.875rem', fontSize: '0.8125rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={14} /> {placeError}
              </div>
            )}

            <div style={{ marginTop: '1.25rem' }}>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handlePlaceOrder}
                isLoading={placing}
                disabled={placing || submitted || !selectedAddress || checkoutItems.length === 0}
              >
                {placing ? 'Placing Order...' : 'Place Order'}
              </Button>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={14} color="var(--color-success)" />
                <span>Secure KILLEON Checkout</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.6875rem', lineHeight: 1.4, color: 'var(--color-text-muted)' }}>
                Your order information and shipping address are securely processed and verified with end-to-end encryption.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Address Modal ── */}
      <Modal
        isOpen={showAddressModal}
        onClose={() => { setShowAddressModal(false); setEditingAddress(null); }}
        title={editingAddress ? 'Edit Address' : 'Add New Address'}
        maxWidth="600px"
      >
        <AddressForm
          initial={editingAddress || EMPTY_FORM}
          onSave={handleSaveAddress}
          onCancel={() => { setShowAddressModal(false); setEditingAddress(null); }}
        />
      </Modal>
    </PageContainer>
  );
}
