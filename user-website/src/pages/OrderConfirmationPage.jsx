import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle,
  Package,
  MapPin,
  Tag,
  Truck,
  ShoppingBag,
  ClipboardList,
  Loader2,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import { orderService } from '../services/orderService';
import { formatINR } from '../utils/currency';

function formatDate(isoString) {
  try {
    return new Date(isoString).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export default function OrderConfirmationPage() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(() => orderService.getOrderById(orderId));
  const [loading, setLoading] = useState(!order);

  useEffect(() => {
    let isMounted = true;
    if (!order && orderId) {
      setLoading(true);
      orderService
        .fetchOrderById(orderId)
        .then((res) => {
          if (isMounted) setOrder(res);
        })
        .catch((err) => {
          console.error('[OrderConfirmation] Error fetching order:', err);
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [orderId, order]);

  if (loading) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '6rem 1.25rem', textAlign: 'center' }}>
          <Loader2 size={40} style={{ animation: 'spin 0.8s linear infinite', color: 'var(--color-warm-accent)', margin: '0 auto 1.5rem' }} />
          <h2 style={{ color: 'var(--color-primary-chocolate)' }}>Loading Order Details...</h2>
        </div>
      </PageContainer>
    );
  }

  if (!order) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '4rem 1.25rem', textAlign: 'center' }}>
          <Package size={56} color="var(--color-warm-accent)" style={{ margin: '0 auto 1.25rem' }} />
          <h1 style={{ color: 'var(--color-primary-chocolate)', marginBottom: '0.75rem' }}>Order Not Found</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '2rem' }}>
            We could not find an order with ID <strong>{orderId}</strong>.
          </p>
          <Button to="/my-orders" variant="primary" icon={ClipboardList}>View My Orders</Button>
        </div>
      </PageContainer>
    );
  }

  const addr = order.shippingAddress;

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '760px' }}>

        {/* ── Success Banner ── */}
        <div style={{
          textAlign: 'center',
          backgroundColor: 'var(--color-success-bg)',
          border: '1px solid var(--color-success-border)',
          borderRadius: 'var(--radius-xl)',
          padding: '2.5rem 2rem',
          marginBottom: '2rem',
        }}>
          <CheckCircle size={56} color="var(--color-success)" style={{ margin: '0 auto 1rem', display: 'block' }} />
          <h1 style={{ fontSize: '1.875rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem' }}>
            Order Confirmed!
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9375rem', marginBottom: '1rem' }}>
            Thank you for shopping with KILLEON. Your order has been successfully placed.
          </p>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'var(--color-white)',
            border: '1px solid var(--color-success-border)',
            borderRadius: 'var(--radius-full)',
            padding: '0.5rem 1.25rem',
            fontSize: '0.875rem',
            fontWeight: 700,
            color: 'var(--color-primary-chocolate)',
            letterSpacing: '0.04em',
          }}>
            <Package size={15} />
            Order ID: {order.id}
          </div>
          <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '0.75rem' }}>
            Placed on {formatDate(order.createdAt)}
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          {/* ── Items ── */}
          <div style={{ backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingBag size={17} /> Items Ordered
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {order.items.map((item) => (
                <div key={`${item.id}-${item.selectedColor}`} style={{ display: 'flex', gap: '0.875rem', alignItems: 'center' }}>
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    style={{ width: '68px', height: '68px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-cream-bg)', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-warm-accent)', fontWeight: 700, margin: 0, textTransform: 'uppercase' }}>{item.brand}</p>
                    <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-primary)', margin: '2px 0' }}>
                      <Link to={`/product/${item.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>{item.name}</Link>
                    </p>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                      Colour: <strong>{item.color || item.selectedColor}</strong>
                      {item.style && <span> • Style: {item.style}</span>}
                      {item.sku && <span> • SKU: {item.sku}</span>}
                      &nbsp;|&nbsp; Qty: {item.quantity} &nbsp;|&nbsp; {formatINR(item.price)} each
                    </p>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-primary-chocolate)', whiteSpace: 'nowrap' }}>
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Price Summary ── */}
          <div style={{ backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={17} /> Payment Summary
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem', fontSize: '0.875rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-secondary)' }}>Items Subtotal</span>
                <span style={{ fontWeight: 600 }}>{formatINR(order.pricing.subtotal)}</span>
              </div>
              {order.pricing.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-success)' }}>
                  <span>Coupon Savings ({order.pricing.couponCode})</span>
                  <span style={{ fontWeight: 700 }}>- {formatINR(order.pricing.discount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--color-text-secondary)' }}>
                  <Truck size={13} /> Shipping
                </span>
                <span style={{ fontWeight: 600, color: order.pricing.shipping === 0 ? 'var(--color-success)' : 'inherit' }}>
                  {order.pricing.shipping === 0 ? 'FREE' : formatINR(order.pricing.shipping)}
                </span>
              </div>
              {order.pricing.embeddedGst > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  <span>Incl. GST (18%)</span>
                  <span>{formatINR(order.pricing.embeddedGst)}</span>
                </div>
              )}
              <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', fontSize: '1rem', fontWeight: 800, color: 'var(--color-primary-chocolate)' }}>
                <span>Total Paid</span>
                <span>{formatINR(order.pricing.total)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                <span>Payment Method</span>
                <span style={{ fontWeight: 600 }}>{order.paymentMethod}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                <span>Payment Status</span>
                <span style={{ fontWeight: 700, color: order.paymentStatus.toLowerCase().includes('paid') ? 'var(--color-success)' : 'var(--color-warning)' }}>
                  {order.paymentStatus}
                </span>
              </div>
            </div>
          </div>

          {/* ── Delivery Address ── */}
          {addr && (
            <div style={{ backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', boxShadow: 'var(--shadow-sm)' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={17} /> Delivery Address
              </h2>
              <p style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-text-primary)', margin: '0 0 4px' }}>{addr.fullName}</p>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0 0 2px', lineHeight: 1.6 }}>
                {addr.houseBuilding}, {addr.street}
              </p>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0 0 2px' }}>
                {addr.locality}, {addr.city} – {addr.pincode}
              </p>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0 0 2px' }}>
                {addr.state}
              </p>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
                Mobile: {addr.phone}
              </p>
            </div>
          )}

          {/* ── What's next ── */}
          <div style={{ backgroundColor: 'var(--color-cream-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '1.25rem 1.5rem' }}>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
              <strong style={{ color: 'var(--color-primary-chocolate)' }}>What happens next?</strong>
              {' '}Our atelier team will process and pack your order within 1–2 business days. You will receive a demo status update in My Orders.
            </p>
          </div>

          {/* ── CTAs ── */}
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Button to="/my-orders" variant="primary" icon={ClipboardList}>Track in My Orders</Button>
            <Button to="/shop" variant="secondary" icon={ShoppingBag}>Continue Shopping</Button>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
