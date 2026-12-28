/**
 * MyCouponsTab — KILLEON BAGS
 *
 * Shows admin coupons with real per-customer status fetched from MongoDB.
 * Also shows QR-issued coupons from the IssuedCoupon collection.
 * Data survives logout, login, and device changes.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  Copy, Check, TicketPercent, CalendarDays, Tag,
  CheckCircle2, XCircle, Clock, RotateCcw, AlertTriangle,
} from 'lucide-react';
import { api, getGuestId } from '../../services/api';
import './MyCouponsTab.css';

function formatDate(date) {
  if (!date) return 'No expiry';
  return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);
}

// ─── Status display helpers ───────────────────────────────────────────────────

function StatusPill({ status }) {
  const configs = {
    AVAILABLE:            { label: 'Available',       bg: '#E9F8EF', color: '#16834b' },
    CLAIMED:              { label: 'Claimed',         bg: '#E9F8EF', color: '#16834b' },
    ALREADY_CLAIMED:      { label: 'Already Claimed', bg: '#E9F8EF', color: '#16834b' },
    REDEEMED:             { label: 'Already Used',    bg: '#F3F4F6', color: '#6B7280' },
    USED:                 { label: 'Already Used',    bg: '#F3F4F6', color: '#6B7280' },
    ALREADY_USED:         { label: 'Already Used',    bg: '#F3F4F6', color: '#6B7280' },
    EXPIRED:              { label: 'Expired',         bg: '#FEE2E2', color: '#DC2626' },
    APPLIED:              { label: 'At Checkout',     bg: '#FEF3C7', color: '#D97706' },
    CANCELLED:            { label: 'Cancelled',       bg: '#F3F4F6', color: '#9CA3AF' },
    INACTIVE:             { label: 'Inactive',        bg: '#F3F4F6', color: '#9CA3AF' },
    CAMPAIGN_RESTRICTED:  { label: 'Already Redeemed',bg: '#FFF3E0', color: '#E65100' },
  };
  const cfg = configs[status?.toUpperCase()] || { label: status || '—', bg: '#F3F4F6', color: '#6B7280' };
  return (
    <span style={{ background: cfg.bg, color: cfg.color, padding: '5px 10px', borderRadius: '20px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>
      {cfg.label}
    </span>
  );
}

// ─── Single coupon card ────────────────────────────────────────────────────────

function CouponCard({ coupon, type, onCopy, copiedCode }) {
  const code = coupon.code || coupon.couponCode;
  const isCopied = copiedCode === code;

  // Determine status display
  let status = 'AVAILABLE';
  let isUsed = false;
  let isExpired = false;

  if (type === 'admin') {
    const cs = coupon.customerStatus;
    const now = new Date();
    isExpired = coupon.expiryDate && new Date(coupon.expiryDate) < now;
    if (isExpired) status = 'EXPIRED';
    else if (!coupon.active || coupon.status !== 'active') { status = 'INACTIVE'; isUsed = false; }
    else if (cs?.status === 'CAMPAIGN_RESTRICTED') { status = 'CAMPAIGN_RESTRICTED'; isUsed = true; }
    else if (cs?.isUsed) { status = 'USED'; isUsed = true; }
    else if (cs?.isClaimed) status = 'CLAIMED';
    else status = 'AVAILABLE';
  } else {
    // QR issued coupon
    status = coupon.effectiveStatus || coupon.status || 'CLAIMED';
    isUsed = status === 'REDEEMED' || status === 'USED' || status === 'ALREADY_USED';
    isExpired = status === 'EXPIRED' || (coupon.expiryDate && new Date(coupon.expiryDate) < new Date());
  }
  const isInactive = status === 'INACTIVE';
  const isDisabled = isUsed || isExpired || isInactive;

  const discountLabel = (() => {
    if (type === 'admin') {
      if (coupon.type === 'percentage' || coupon.type === 'percent') return `${coupon.discountValue}% OFF`;
      if (coupon.type === 'fixed' || coupon.type === 'flat') return `₹${coupon.discountValue} OFF`;
      return 'Free Shipping';
    } else {
      if (coupon.discountType === 'PERCENTAGE') return `${coupon.discountValue}% OFF`;
      if (coupon.discountType === 'FIXED') return `₹${coupon.discountValue} OFF`;
      return 'Free Shipping';
    }
  })();

  const minOrder = coupon.minOrderValue || coupon.minOrder || 0;
  const expiryDate = coupon.expiryDate;
  const description = type === 'admin' ? (coupon.description || '') : (coupon.offerId?.title || coupon.couponCode || '');

  return (
    <div className="coupon-card" style={{ opacity: isUsed || isExpired ? 0.72 : 1 }}>
      <div className="coupon-card-top">
        <div className="coupon-discount">{discountLabel}</div>
        <StatusPill status={status} />
      </div>

      <h3>{code}</h3>

      {description && <p className="coupon-description">{description}</p>}

      <div className="coupon-details">
        {minOrder > 0 && (
          <div>
            <Tag size={15} />
            <span>Min order: {formatINR(minOrder)}</span>
          </div>
        )}
        <div>
          <CalendarDays size={15} />
          <span>Valid until {formatDate(expiryDate)}</span>
        </div>
        {type === 'admin' && coupon.customerStatus && (
          <div>
            <CheckCircle2 size={15} />
            <span>
              Used {coupon.customerStatus.usedCount}/{coupon.customerStatus.perCustomerLimit} time{coupon.customerStatus.perCustomerLimit !== 1 ? 's' : ''}
              {!isUsed && coupon.customerStatus.remaining > 0 && ` — ${coupon.customerStatus.remaining} remaining`}
            </span>
          </div>
        )}
      </div>

      <div className="coupon-card-footer">
        <span className="coupon-code-label">COUPON CODE</span>
        {!isDisabled ? (
          <button
            type="button"
            className="coupon-copy-button"
            onClick={() => onCopy(code)}
            style={isCopied ? { background: '#16834b' } : undefined}
          >
            {isCopied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy Code</>}
          </button>
        ) : (
          <span style={{ fontSize: '11px', color: '#9CA3AF', fontWeight: 600 }}>
            {isUsed ? '✓ Already Used' : isInactive ? '• Inactive' : '✗ Expired'}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function MyCouponsTab({ guestId: propGuestId }) {
  const guestId = propGuestId || getGuestId();

  const [loading, setLoading] = useState(true);
  const [adminCoupons, setAdminCoupons] = useState([]);
  const [issuedCoupons, setIssuedCoupons] = useState([]);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [adminRes, issuedRes] = await Promise.allSettled([
        api.get('/coupons', { includeAll: 'true' }),
        api.get('/coupons/my-coupons'),
      ]);

      if (adminRes.status === 'fulfilled') {
        setAdminCoupons(adminRes.value?.coupons || []);
      }
      if (issuedRes.status === 'fulfilled') {
        setIssuedCoupons(issuedRes.value?.coupons || []);
      }
    } catch (err) {
      setError('Could not load coupons. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick, guestId]);

  const handleCopy = async (code) => {
    try { await navigator.clipboard.writeText(code); } catch {}
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2500);
  };

  const totalCount = adminCoupons.length + issuedCoupons.length;

  return (
    <div className="my-coupons-tab">
      <div className="my-coupons-header">
        <div>
          <h2>My Coupons</h2>
          <p>Coupon statuses are stored permanently in our database and persist across devices.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div className="my-coupons-count">
            <TicketPercent size={20} />
            <span>{totalCount} Coupon{totalCount !== 1 ? 's' : ''}</span>
          </div>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            style={{ padding: '8px', borderRadius: '8px', border: '1px solid #e8e8e8', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
            title="Refresh coupon status"
          >
            <RotateCcw size={16} color="#888" />
          </button>
        </div>
      </div>

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: '8px', color: '#DC2626', fontSize: '14px', marginBottom: '16px' }}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
          <RotateCcw size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: '8px' }} />
          <p>Loading your coupon history…</p>
        </div>
      ) : totalCount === 0 ? (
        <div className="coupons-empty">
          <TicketPercent size={45} />
          <h3>No Coupons Yet</h3>
          <p>Promotional coupons and QR offer codes you've claimed will appear here.</p>
        </div>
      ) : (
        <>
          {/* Admin coupons */}
          {adminCoupons.length > 0 && (
            <>
              {issuedCoupons.length > 0 && (
                <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#666', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px', marginTop: '8px' }}>
                  Promotional Codes
                </h3>
              )}
              <div className="coupons-grid">
                {adminCoupons.map((coupon) => (
                  <CouponCard
                    key={coupon._id || coupon.code}
                    coupon={coupon}
                    type="admin"
                    onCopy={handleCopy}
                    copiedCode={copiedCode}
                  />
                ))}
              </div>
            </>
          )}

          {/* QR issued coupons */}
          {issuedCoupons.length > 0 && (
            <>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: '#666', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px', marginTop: adminCoupons.length > 0 ? '24px' : '8px' }}>
                QR Offer Coupons
              </h3>
              <div className="coupons-grid">
                {issuedCoupons.map((coupon) => (
                  <CouponCard
                    key={coupon._id}
                    coupon={coupon}
                    type="issued"
                    onCopy={handleCopy}
                    copiedCode={copiedCode}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
