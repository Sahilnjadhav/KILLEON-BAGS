import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  ChevronDown,
  ChevronUp,
  MapPin,
  Tag,
  Truck,
  RotateCcw,
  XCircle,
  ShoppingBag,
  AlertTriangle,
  Check,
  Clock,
  Loader2,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { orderService, ORDER_STATUSES } from '../services/orderService';
import { productService } from '../services/productService';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/currency';

/* ──────────────────────── helpers ────────────────────────────── */
function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}

function formatDateShort(iso) {
  try {
    return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return iso; }
}

/* ──────────────────────── constants ──────────────────────────── */
const TIMELINE_STEPS = [
  ORDER_STATUSES.PLACED,
  ORDER_STATUSES.CONFIRMED,
  ORDER_STATUSES.SHIPPED,
  ORDER_STATUSES.OUT_FOR_DELIVERY,
  ORDER_STATUSES.DELIVERED,
];

const STATUS_CONFIG = {
  [ORDER_STATUSES.PLACED]:           { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  [ORDER_STATUSES.CONFIRMED]:        { color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  [ORDER_STATUSES.SHIPPED]:          { color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  [ORDER_STATUSES.OUT_FOR_DELIVERY]: { color: '#B45309', bg: '#FEF3C7', border: '#FDE68A' },
  [ORDER_STATUSES.DELIVERED]:        { color: 'var(--color-success)', bg: 'var(--color-success-bg)', border: 'var(--color-success-border)' },
  [ORDER_STATUSES.CANCELLED]:        { color: 'var(--color-error)', bg: 'var(--color-error-bg)', border: 'var(--color-error-border)' },
};

/* ──────────────────────── Status badge ───────────────────────── */
function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || { color: 'var(--color-text-muted)', bg: '#f5f5f5', border: '#e0e0e0' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: '5px',
      backgroundColor: cfg.bg, border: `1px solid ${cfg.border}`,
      color: cfg.color, borderRadius: 'var(--radius-full)',
      padding: '3px 10px', fontSize: '0.75rem', fontWeight: 700,
      textTransform: 'uppercase', letterSpacing: '0.04em',
    }}>
      {status}
    </span>
  );
}

/* ──────────────────────── Progress Tracker ───────────────────── */
function OrderProgressTracker({ order }) {
  if (order.status === ORDER_STATUSES.CANCELLED) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0.75rem 1rem', backgroundColor: 'var(--color-error-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-error-border)', fontSize: '0.8125rem', color: 'var(--color-error)' }}>
        <XCircle size={15} />
        <span>This order was cancelled.</span>
      </div>
    );
  }

  const currentIdx = TIMELINE_STEPS.indexOf(order.status);
  return (
    <div style={{ overflowX: 'auto', paddingBottom: '4px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', minWidth: '480px', gap: 0 }}>
        {TIMELINE_STEPS.map((step, idx) => {
          const done = idx <= currentIdx;
          const active = idx === currentIdx;
          const stepCfg = done ? STATUS_CONFIG[ORDER_STATUSES.DELIVERED] : { color: 'var(--color-text-muted)', bg: '#f5f5f5', border: '#e0e0e0' };
          const timelineEntry = order.timeline?.find((t) => t.status === step);

          return (
            <React.Fragment key={step}>
              {/* Step */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: '0 0 auto', width: '90px' }}>
                <div style={{
                  width: '32px', height: '32px', borderRadius: '50%',
                  backgroundColor: done ? 'var(--color-success)' : 'var(--color-cream-bg)',
                  border: `2px solid ${done ? 'var(--color-success)' : 'var(--color-border)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: active ? '0 0 0 4px var(--color-success-bg)' : 'none',
                  transition: 'all 0.2s',
                }}>
                  {done
                    ? <Check size={15} color="#fff" strokeWidth={3} />
                    : <Clock size={13} color="var(--color-text-muted)" />
                  }
                </div>
                <p style={{ fontSize: '0.65rem', fontWeight: active ? 700 : 500, color: done ? 'var(--color-success)' : 'var(--color-text-muted)', textAlign: 'center', margin: '5px 0 0', lineHeight: 1.3 }}>
                  {step}
                </p>
                {timelineEntry && (
                  <p style={{ fontSize: '0.6rem', color: 'var(--color-text-muted)', textAlign: 'center', margin: '2px 0 0', lineHeight: 1.2 }}>
                    {formatDateShort(timelineEntry.timestamp)}
                  </p>
                )}
              </div>
              {/* Connector */}
              {idx < TIMELINE_STEPS.length - 1 && (
                <div style={{
                  flex: 1, height: '2px', marginTop: '15px',
                  backgroundColor: idx < currentIdx ? 'var(--color-success)' : 'var(--color-border)',
                  transition: 'background-color 0.3s',
                }} />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────────────── Order Card ─────────────────────────── */
function OrderCard({ order, onCancelClick, onReorder }) {
  const [expanded, setExpanded] = useState(false);
  const canCancel = order.status === ORDER_STATUSES.PLACED || order.status === ORDER_STATUSES.CONFIRMED;
  const addr = order.shippingAddress;

  return (
    <div style={{ backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: 'var(--shadow-sm)' }}>

      {/* ── Card Header ── */}
      <div
        style={{ padding: '1.125rem 1.5rem', cursor: 'pointer', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', borderBottom: expanded ? '1px solid var(--color-border)' : 'none' }}
        onClick={() => setExpanded((v) => !v)}
        role="button"
        aria-expanded={expanded}
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setExpanded((v) => !v)}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <Package size={20} color="var(--color-warm-accent)" style={{ flexShrink: 0 }} />
          <div>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '0 0 2px' }}>Order ID</p>
            <p style={{ fontWeight: 800, fontSize: '0.9375rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>{order.id}</p>
          </div>
          <div>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '0 0 2px' }}>Placed On</p>
            <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)', margin: 0 }}>{formatDateShort(order.createdAt)}</p>
          </div>
          <div>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: '0 0 2px' }}>Total</p>
            <p style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--color-primary-chocolate)', margin: 0 }}>{formatINR(order.pricing.total)}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <StatusBadge status={order.status} />
          {expanded ? <ChevronUp size={18} color="var(--color-text-muted)" /> : <ChevronDown size={18} color="var(--color-text-muted)" />}
        </div>
      </div>

      {/* ── Expanded Details ── */}
      {expanded && (
        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          {/* Progress Tracker */}
          <OrderProgressTracker order={order} />

          {/* Items */}
          <div>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '0.875rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShoppingBag size={15} /> Items
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {order.items.map((item) => (
                <div key={`${item.id}-${item.selectedColor}`} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    style={{ width: '58px', height: '58px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-cream-bg)', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-warm-accent)', fontWeight: 700, margin: 0, textTransform: 'uppercase' }}>{item.brand}</p>
                    <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)', margin: '2px 0' }}>
                      <Link to={`/product/${item.slug}`} style={{ color: 'inherit', textDecoration: 'none' }}>{item.name}</Link>
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                      Colour: <strong>{item.color || item.selectedColor}</strong>
                      {item.style && <span> • Style: {item.style}</span>}
                      {item.sku && <span> • SKU: {item.sku}</span>}
                      &nbsp;|&nbsp; Qty: {item.quantity} | {formatINR(item.price)} each
                    </p>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-primary-chocolate)', whiteSpace: 'nowrap' }}>
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Payment summary */}
          <div style={{ backgroundColor: 'var(--color-cream-surface)', borderRadius: 'var(--radius-md)', padding: '1rem 1.125rem' }}>
            <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Tag size={14} /> Payment
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.8125rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-secondary)' }}>Subtotal</span>
                <span>{formatINR(order.pricing.subtotal)}</span>
              </div>
              {order.pricing.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-success)' }}>
                  <span>Discount ({order.pricing.couponCode})</span>
                  <span>- {formatINR(order.pricing.discount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Truck size={12} /> Shipping
                </span>
                <span style={{ color: order.pricing.shipping === 0 ? 'var(--color-success)' : 'inherit' }}>
                  {order.pricing.shipping === 0 ? 'FREE' : formatINR(order.pricing.shipping)}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed var(--color-border)', paddingTop: '0.4rem', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
                <span>Total</span>
                <span>{formatINR(order.pricing.total)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                <span>Method</span>
                <span>{order.paymentMethod} — <span style={{ color: order.paymentStatus.toLowerCase().includes('paid') ? 'var(--color-success)' : 'var(--color-warning)' }}>{order.paymentStatus}</span></span>
              </div>
            </div>
          </div>

          {/* Delivery Address */}
          {addr && (
            <div>
              <h3 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={14} /> Delivery Address
              </h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.65 }}>
                <strong>{addr.fullName}</strong><br />
                {addr.houseBuilding}, {addr.street}<br />
                {addr.locality}, {addr.city} – {addr.pincode}, {addr.state}<br />
                Mobile: {addr.phone}
              </p>
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
            <Button
              variant="secondary"
              size="sm"
              icon={RotateCcw}
              onClick={() => onReorder(order)}
            >
              Reorder
            </Button>
            {canCancel && (
              <Button
                variant="secondary"
                size="sm"
                icon={XCircle}
                onClick={() => onCancelClick(order)}
                style={{ borderColor: 'var(--color-error)', color: 'var(--color-error)' }}
              >
                Cancel Order
              </Button>
            )}
            <Link
              to={`/order-confirmation/${order.id}`}
              style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-warm-accent)', display: 'flex', alignItems: 'center', gap: '4px', textDecoration: 'none', marginLeft: 'auto', alignSelf: 'center' }}
            >
              Full Details
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────── Main Page ─────────────────────────── */
export default function MyOrdersPage() {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();

  const [orders, setOrders] = useState(() => orderService.getOrders());
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [reorderMsg, setReorderMsg] = useState('');

  // Fetch real orders from backend on mount and auth change
  useEffect(() => {
    let isMounted = true;
    const loadOrders = async () => {
      setLoading(true);
      try {
        const list = await orderService.fetchMyOrders();
        if (isMounted) setOrders(list || []);
      } catch (err) {
        console.error('[MyOrdersPage] Error loading orders from backend:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadOrders();
    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  /* ── Filter / sort ── */
  const [filterStatus, setFilterStatus] = useState('All');
  const statusOptions = ['All', ...Object.values(ORDER_STATUSES)];

  const filtered = useMemo(() => {
    const list = filterStatus === 'All' ? orders : orders.filter((o) => o.status === filterStatus);
    return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [orders, filterStatus]);

  /* ── Cancel order ── */
  const handleConfirmCancel = useCallback(async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    setCancelError('');
    try {
      await orderService.cancelOrder(cancelTarget.id, cancelReason || 'Cancelled by customer');
      const updated = await orderService.fetchMyOrders();
      setOrders(updated || []);
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setCancelError(err.message || 'Failed to cancel order.');
    } finally {
      setCancelLoading(false);
    }
  }, [cancelTarget, cancelReason]);

  /* ── Reorder ── */
  const handleReorder = useCallback((order) => {
    let addedCount = 0;
    const outOfStockNames = [];

    order.items.forEach((item) => {
      const liveProduct = productService.getProductById(item.id);
      const currentStock = liveProduct ? (liveProduct.stockQuantity || 0) : 0;

      if (!liveProduct || currentStock <= 0) {
        outOfStockNames.push(item.name);
        return;
      }

      const safeQty = Math.min(currentStock, item.quantity);
      const result = addToCart(
        {
          ...liveProduct,
          selectedColor: item.selectedColor,
        },
        safeQty,
        item.selectedColor
      );

      if (result.success) addedCount++;
    });

    if (addedCount > 0) {
      const msg = outOfStockNames.length > 0
        ? `Added ${addedCount} item(s) to cart. Note: ${outOfStockNames.join(', ')} currently out of stock.`
        : `${addedCount} item(s) from Order ${order.id} added to your cart.`;
      setReorderMsg(msg);
      setTimeout(() => setReorderMsg(''), 4000);
      navigate('/cart');
    } else {
      setReorderMsg(`Could not reorder items: ${outOfStockNames.join(', ')} currently out of stock.`);
      setTimeout(() => setReorderMsg(''), 5000);
    }
  }, [addToCart, navigate]);

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'My Orders' }]} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', margin: '1.25rem 0 1.75rem' }}>
          <div>
            <h1 style={{ fontSize: '1.875rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>My Orders</h1>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem', margin: '4px 0 0' }}>
              {orders.length} order{orders.length !== 1 ? 's' : ''} in your history
            </p>
          </div>

          {/* Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {statusOptions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilterStatus(s)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: `1px solid ${filterStatus === s ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                  backgroundColor: filterStatus === s ? 'var(--color-warm-accent-light)' : 'var(--color-white)',
                  color: filterStatus === s ? 'var(--color-warm-accent)' : 'var(--color-text-secondary)',
                  transition: 'all 0.15s',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Reorder message */}
        {reorderMsg && (
          <div style={{ marginBottom: '1rem', backgroundColor: 'var(--color-success-bg)', border: '1px solid var(--color-success-border)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1rem', fontSize: '0.875rem', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Check size={15} /> {reorderMsg}
          </div>
        )}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 1rem', gap: '1rem', color: 'var(--color-text-secondary)' }}>
            <Loader2 size={32} style={{ animation: 'spin 0.8s linear infinite', color: 'var(--color-warm-accent)' }} />
            <p style={{ margin: 0, fontSize: '0.9375rem' }}>Loading your order history...</p>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title={filterStatus === 'All' ? "You haven't placed any orders yet." : `No ${filterStatus} Orders`}
            description={filterStatus === 'All' ? 'Your order history will appear here once you place your first order.' : `You have no orders with status "${filterStatus}".`}
            actionText="Start Shopping"
            actionTo="/shop"
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {filtered.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onCancelClick={(o) => { setCancelTarget(o); setCancelReason(''); setCancelError(''); }}
                onReorder={handleReorder}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Cancel Confirmation Modal ── */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Order"
        maxWidth="480px"
      >
        {cancelTarget && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', backgroundColor: 'var(--color-error-bg)', border: '1px solid var(--color-error-border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem 1rem' }}>
              <AlertTriangle size={16} color="var(--color-error)" style={{ flexShrink: 0, marginTop: '1px' }} />
              <div style={{ fontSize: '0.875rem', color: 'var(--color-error)' }}>
                <p style={{ fontWeight: 700, margin: '0 0 2px' }}>Cancel Order {cancelTarget.id}?</p>
                <p style={{ margin: 0, color: 'var(--color-text-secondary)' }}>This action cannot be undone. Inventory will be restored for demo purposes.</p>
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', display: 'block', marginBottom: '4px' }}>
                Reason (Optional)
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Ordered by mistake, found better price..."
                rows={3}
                style={{ width: '100%', padding: '0.6rem 0.875rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', fontSize: '0.875rem', resize: 'vertical', boxSizing: 'border-box', fontFamily: 'inherit' }}
              />
            </div>

            {cancelError && (
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-error)', margin: 0 }}>{cancelError}</p>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <Button variant="secondary" size="sm" onClick={() => setCancelTarget(null)}>Keep Order</Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmCancel}
                isLoading={cancelLoading}
                disabled={cancelLoading}
                style={{ backgroundColor: 'var(--color-error)', borderColor: 'var(--color-error)' }}
              >
                Confirm Cancellation
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
