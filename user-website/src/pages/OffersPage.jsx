/**
 * OffersPage — KILLEON BAGS Customer Website
 *
 * Fetches live offers from backend AND the customer's personal coupon status.
 * Shows AVAILABLE / CLAIMED / ALREADY USED / EXPIRED per-customer state
 * stored permanently in MongoDB (survives logout, device change, page refresh).
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy, Check, Sparkles, Clock, ChevronRight, ShieldAlert,
  ArrowRight, Gift, CheckCircle2, XCircle, AlertTriangle,
  RotateCcw, Tag,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { api, getGuestId } from '../services/api';
import { formatINR } from '../utils/currency';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return dateStr; }
}

// ─── Status config ─────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  AVAILABLE:            { label: 'Active',              pill: 'var(--color-success)',                pillBg: 'var(--color-success-bg)' },
  CLAIMED:              { label: 'Active',              pill: 'var(--color-success)',                pillBg: 'var(--color-success-bg)' },
  USED:                 { label: 'Already Used',        pill: 'var(--color-text-muted)',             pillBg: 'var(--color-cream-bg)' },
  ALREADY_USED:         { label: 'Already Used',        pill: 'var(--color-text-muted)',             pillBg: 'var(--color-cream-bg)' },
  EXPIRED:              { label: 'Expired',             pill: 'var(--color-error)',                  pillBg: 'var(--color-error-bg, #FEE2E2)' },
  INACTIVE:             { label: 'Inactive',            pill: 'var(--color-text-muted)',             pillBg: 'var(--color-cream-bg)' },
  GLOBAL_LIMIT_REACHED: { label: 'Limit Reached',       pill: 'var(--color-text-muted)',             pillBg: 'var(--color-cream-bg)' },
  CAMPAIGN_RESTRICTED:  { label: 'Already Redeemed',    pill: 'var(--color-warning, #EF6C00)',       pillBg: 'var(--color-warning-bg, #FFF3E0)' },
  upcoming:             { label: 'Upcoming',            pill: 'var(--color-warning)',                pillBg: 'var(--color-warning-bg)' },
};

function offerDateStatus(offer) {
  const now = new Date();
  const start = offer.startDate || offer.validFrom;
  const end = offer.expiryDate || offer.validUntil;
  if (end && new Date(end) < now) return 'expired';
  if (start && new Date(start) > now) return 'upcoming';
  return 'active';
}

// ─── Coupon action button ──────────────────────────────────────────────────────

function CouponActionButton({ offer, customerStatus, onCopied }) {
  const [copied, setCopied] = useState(false);
  const dateStatus = offerDateStatus(offer);

  const handleCopy = async (code) => {
    try { await navigator.clipboard.writeText(code); } catch {}
    setCopied(true);
    onCopied?.(code);
    setTimeout(() => setCopied(false), 2500);
  };

  if (dateStatus === 'expired') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-error)', opacity: 0.75 }}>
        <XCircle size={14} /> EXPIRED
      </span>
    );
  }

  if (dateStatus === 'upcoming') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-warning)' }}>
        <Clock size={14} /> UPCOMING
      </span>
    );
  }

  if (customerStatus?.status === 'INACTIVE' || (!offer.active && offer.status !== 'active')) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', backgroundColor: 'var(--color-cream-bg)', padding: '5px 10px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)' }}>
        INACTIVE
      </span>
    );
  }

  if (customerStatus?.status === 'CAMPAIGN_RESTRICTED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-warning, #EF6C00)', backgroundColor: 'var(--color-warning-bg, #FFF3E0)', padding: '5px 10px', borderRadius: 'var(--radius-full)', border: '1px solid #FFCC80' }}>
        <CheckCircle2 size={13} /> ALREADY REDEEMED
      </span>
    );
  }

  if (customerStatus?.isUsed) {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', backgroundColor: 'var(--color-cream-bg)', padding: '5px 10px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)' }}>
        <CheckCircle2 size={13} /> ALREADY USED
      </span>
    );
  }

  // Has a code to copy (admin coupon or QR offer)
  const code = offer.code || offer.couponCode;
  if (code) {
    return (
      <button
        type="button"
        onClick={() => handleCopy(code)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '5px',
          fontSize: '0.75rem', fontWeight: 700,
          color: copied ? 'var(--color-success)' : 'var(--color-warm-accent)',
          padding: '5px 10px', borderRadius: 'var(--radius-xs)',
          backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)',
          cursor: 'pointer', transition: 'all 0.2s',
        }}
        aria-label={`Copy coupon code ${code}`}
      >
        {copied ? <><Check size={12} /> Copied!</> : <><Copy size={12} /> Copy Code</>}
      </button>
    );
  }

  return null;
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function OffersPage() {
  const { addToast } = useApp();
  const { user } = useAuth();
  const guestId = getGuestId();

  const [loading, setLoading] = useState(true);
  const [coupons, setCoupons] = useState([]);     // admin coupons from backend
  const [filter, setFilter] = useState('all');
  const [copiedCode, setCopiedCode] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // ── Fetch admin coupons with customer status ───────────────────────────────
  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/coupons', { includeAll: 'true' });
      setCoupons(res.coupons || []);
    } catch (err) {
      console.error('[OffersPage] Failed to load coupons:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons, refreshTick, user, guestId]);

  const handleCopied = (code) => {
    setCopiedCode(code);
    addToast(`Coupon code "${code}" copied!`, 'success');
    setTimeout(() => setCopiedCode(null), 2500);
  };

  // ── Build enriched offer list ──────────────────────────────────────────────
  const enrichedOffers = useMemo(() => {
    return coupons.map((coupon) => {
      const dateStatus = offerDateStatus({
        expiryDate: coupon.expiryDate,
        startDate: coupon.startDate,
      });
      const cs = coupon.customerStatus;
      let displayStatus;
      if (dateStatus === 'expired') displayStatus = 'EXPIRED';
      else if (dateStatus === 'upcoming') displayStatus = 'upcoming';
      else if (!coupon.active || coupon.status !== 'active') displayStatus = 'INACTIVE';
      else if (cs?.status === 'CAMPAIGN_RESTRICTED') displayStatus = 'CAMPAIGN_RESTRICTED';
      else if (cs?.isUsed) displayStatus = 'USED';
      else if (cs?.isClaimed) displayStatus = 'CLAIMED';
      else displayStatus = 'AVAILABLE';

      return { ...coupon, _dateStatus: dateStatus, _displayStatus: displayStatus };
    });
  }, [coupons]);

  // ── Filter counts ──────────────────────────────────────────────────────────
  const counts = useMemo(() => ({
    all: enrichedOffers.length,
    active: enrichedOffers.filter((o) => o._dateStatus === 'active' && !o.customerStatus?.isUsed && o._displayStatus !== 'CAMPAIGN_RESTRICTED' && o._displayStatus !== 'INACTIVE').length,
    used: enrichedOffers.filter((o) => o._displayStatus === 'USED' || o._displayStatus === 'CAMPAIGN_RESTRICTED').length,
    expired: enrichedOffers.filter((o) => o._dateStatus === 'expired' || o._displayStatus === 'INACTIVE').length,
  }), [enrichedOffers]);

  const filtered = useMemo(() => {
    if (filter === 'active') return enrichedOffers.filter((o) => o._dateStatus === 'active' && !o.customerStatus?.isUsed && o._displayStatus !== 'CAMPAIGN_RESTRICTED' && o._displayStatus !== 'INACTIVE');
    if (filter === 'used') return enrichedOffers.filter((o) => o._displayStatus === 'USED' || o._displayStatus === 'CAMPAIGN_RESTRICTED');
    if (filter === 'expired') return enrichedOffers.filter((o) => o._dateStatus === 'expired' || o._displayStatus === 'INACTIVE');
    return enrichedOffers;
  }, [enrichedOffers, filter]);

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Offers & Promotions' }]} />

        <SectionHeading
          subtitle="Exclusive Savings"
          title="KILLEON Promotions & Vouchers"
          description="Browse active promotional campaigns. Coupon statuses update in real time based on your account."
          align="center"
        />

        {/* Filter tabs */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', margin: '2rem 0 2.5rem' }} role="tablist">
          {[
            { id: 'all',     label: 'All Offers',    count: counts.all },
            { id: 'active',  label: 'Available',     count: counts.active },
            { id: 'used',    label: 'Already Used',  count: counts.used },
            { id: 'expired', label: 'Expired',       count: counts.expired },
          ].map((tab) => {
            const sel = filter === tab.id;
            return (
              <button
                key={tab.id} type="button" role="tab" aria-selected={sel}
                onClick={() => setFilter(tab.id)}
                style={{
                  padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-full)',
                  border: `1px solid ${sel ? 'var(--color-primary-chocolate)' : 'var(--color-border)'}`,
                  backgroundColor: sel ? 'var(--color-primary-chocolate)' : 'var(--color-white)',
                  color: sel ? '#fff' : 'var(--color-text-primary)',
                  fontSize: '0.875rem', fontWeight: sel ? 700 : 500, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: '8px',
                }}
              >
                <span>{tab.label}</span>
                <span style={{ fontSize: '0.75rem', padding: '2px 7px', borderRadius: 'var(--radius-full)', backgroundColor: sel ? 'rgba(255,255,255,0.2)' : 'var(--color-cream-bg)', color: sel ? '#fff' : 'var(--color-text-secondary)', fontWeight: 700 }}>
                  {tab.count}
                </span>
              </button>
            );
          })}
          <button type="button" onClick={() => setRefreshTick((t) => t + 1)} title="Refresh status" style={{ padding: '0.625rem', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)', backgroundColor: 'var(--color-white)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
            <RotateCcw size={15} color="var(--color-text-muted)" />
          </button>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading offers…" />
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-text-muted)' }}>
            <Tag size={40} style={{ marginBottom: '1rem', opacity: 0.3 }} />
            <p>{filter === 'used' ? 'You have not used any coupons yet.' : filter === 'active' ? 'No available offers right now.' : 'No offers found.'}</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.75rem' }}>
            {filtered.map((offer) => {
              const isExpired = offer._dateStatus === 'expired';
              const isUpcoming = offer._dateStatus === 'upcoming';
              const isInactive = offer._displayStatus === 'INACTIVE';
              const isRestricted = offer._displayStatus === 'CAMPAIGN_RESTRICTED';
              const isUsed = offer._displayStatus === 'USED' || isRestricted;
              const isDisabled = isExpired || isUsed || isInactive;
              const cs = offer.customerStatus;

              const statusCfg = STATUS_CONFIG[offer._displayStatus] || STATUS_CONFIG.AVAILABLE;

              const discountLabel = (() => {
                if (offer.type === 'percentage' || offer.type === 'percent') return `${offer.discountValue}% OFF`;
                if (offer.type === 'fixed' || offer.type === 'flat') return `₹${offer.discountValue} OFF`;
                return 'Free Shipping';
              })();

              return (
                <article
                  key={offer._id || offer.code}
                  style={{
                    backgroundColor: 'var(--color-white)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-sm)',
                    display: 'flex', flexDirection: 'column',
                    overflow: 'hidden',
                    opacity: isExpired || isUsed ? 0.78 : 1,
                    position: 'relative',
                  }}
                >
                  {/* Header */}
                  <div style={{ padding: '1.25rem 1.5rem', backgroundColor: 'var(--color-cream-surface)', borderBottom: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-warm-accent)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      {!isExpired && !isUpcoming && !isUsed && <Sparkles size={13} />}
                      {isUpcoming && <Clock size={13} />}
                      {(isExpired || isUsed) && <ShieldAlert size={13} />}
                      {offer.description?.slice(0, 30) || 'Promotional Offer'}
                    </span>
                    <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '3px 8px', borderRadius: 'var(--radius-full)', backgroundColor: statusCfg.pillBg, color: statusCfg.pill, border: `1px solid ${statusCfg.pill}30` }}>
                      {statusCfg.label}
                    </span>
                  </div>

                  {/* Body */}
                  <div style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <p style={{ fontSize: '1.75rem', fontWeight: 900, color: isUsed || isExpired ? 'var(--color-text-secondary)' : 'var(--color-primary-chocolate)', lineHeight: 1.1, margin: '0 0 0.5rem', letterSpacing: '-0.02em' }}>
                      {discountLabel}
                    </p>

                    <h3 style={{ fontSize: '1rem', color: 'var(--color-primary-chocolate)', lineHeight: 1.35, margin: '0 0 0.5rem' }}>
                      {offer.description || offer.code}
                    </h3>

                    {/* Meta */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.75rem', margin: '0.75rem 0 1.25rem' }}>
                      {(offer.minOrderValue || offer.minOrder) > 0 && (
                        <span style={{ backgroundColor: 'var(--color-cream-bg)', padding: '4px 8px', borderRadius: 'var(--radius-xs)', fontWeight: 600 }}>
                          Min: {formatINR(offer.minOrderValue || offer.minOrder)}
                        </span>
                      )}
                      {offer.maxDiscountAmount > 0 && (
                        <span style={{ backgroundColor: 'var(--color-cream-bg)', padding: '4px 8px', borderRadius: 'var(--radius-xs)', fontWeight: 600 }}>
                          Cap: {formatINR(offer.maxDiscountAmount)}
                        </span>
                      )}
                      {offer.expiryDate && (
                        <span style={{ backgroundColor: 'var(--color-cream-bg)', padding: '4px 8px', borderRadius: 'var(--radius-xs)', display: 'inline-flex', alignItems: 'center', gap: '4px', color: isExpired ? 'var(--color-error)' : 'var(--color-text-secondary)' }}>
                          <Clock size={11} />
                          {isExpired ? `Expired ${formatDate(offer.expiryDate)}` : `Until ${formatDate(offer.expiryDate)}`}
                        </span>
                      )}
                    </div>

                    {/* Per-customer status badge */}
                    {cs && (
                      <div style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem' }}>
                        {cs.isUsed ? (
                          <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <CheckCircle2 size={13} color="var(--color-text-muted)" />
                            Used {cs.usedCount}/{cs.perCustomerLimit} time{cs.perCustomerLimit !== 1 ? 's' : ''}
                          </span>
                        ) : cs.isClaimed ? (
                          <span style={{ color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <CheckCircle2 size={13} />
                            Used {cs.usedCount}/{cs.perCustomerLimit} — {cs.remaining} use{cs.remaining !== 1 ? 's' : ''} remaining
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Tag size={13} />
                            {cs.perCustomerLimit === 1 ? 'One-time use per customer' : `Up to ${cs.perCustomerLimit} uses per customer`}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Coupon code display (not shown for used/expired/inactive/restricted) */}
                    {!isDisabled && offer.code && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--color-cream-surface)', border: '1px dashed var(--color-warm-accent)', padding: '0.625rem 0.875rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem' }}>
                        <div>
                          <span style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)', display: 'block' }}>Coupon Code</span>
                          <span style={{ fontWeight: 800, letterSpacing: '0.08em', color: 'var(--color-primary-chocolate)', fontSize: '1rem', fontFamily: 'monospace' }}>
                            {offer.code}
                          </span>
                        </div>
                        <CouponActionButton offer={offer} customerStatus={cs} onCopied={handleCopied} />
                      </div>
                    )}

                    {/* Already used / restricted / inactive overlay message */}
                    {isUsed && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--color-cream-bg)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                        <CheckCircle2 size={16} color="var(--color-text-muted)" />
                        {isRestricted
                          ? `Already redeemed via the "${cs?.campaignRestrictedBy}" campaign.`
                          : 'You have already used this coupon. It is permanently recorded in our system.'}
                      </div>
                    )}
                    {isInactive && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: 'var(--color-cream-bg)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                        <ShieldAlert size={16} color="var(--color-text-muted)" />
                        This offer is currently inactive.
                      </div>
                    )}
                  </div>

                  {/* Footer */}
                  <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--color-border)', backgroundColor: 'var(--color-cream-surface)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {offer.usageCount || 0} / {offer.usageLimit || '∞'} used globally
                    </span>
                    {!isDisabled ? (
                      <Button to="/cart" variant="primary" size="sm">
                        Shop & Apply
                      </Button>
                    ) : (
                      <Button to="/shop" variant="secondary" size="sm">
                        Browse Store
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom CTA */}
        <div style={{ marginTop: '3.5rem', textAlign: 'center', backgroundColor: 'var(--color-cream-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '2.5rem 1.5rem' }}>
          <Gift size={36} color="var(--color-warm-accent)" style={{ margin: '0 auto 0.75rem' }} />
          <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem' }}>Have a Printed QR Code Card?</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', maxWidth: '520px', margin: '0 auto 1.5rem', lineHeight: 1.6 }}>
            Scan the QR code on your physical offer card to claim your exclusive discount. Coupon usage is tracked permanently in our database.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <Button to="/shop" variant="primary" icon={ArrowRight}>Shop Bags Collection</Button>
            <Button to="/faq" variant="secondary">Read Coupon FAQs</Button>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
