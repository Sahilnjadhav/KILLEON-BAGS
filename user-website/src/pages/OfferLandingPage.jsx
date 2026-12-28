/**
 * OfferLandingPage — /offers/:offerId
 *
 * Shows a single offer fetched from the backend.
 * The offer data is live from MongoDB — no static data.
 * The primary QR claim flow is at /offer/claim/:token (QROfferClaimPage).
 * This page handles admin coupon codes shared publicly.
 */
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Tag, Copy, Check, ShoppingBag, XCircle, Clock, Info, Gift,
  AlertTriangle, RotateCcw,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { offerService } from '../services/offerService';
import { formatINR } from '../utils/currency';

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return dateStr; }
}

function CopyCodeButton({ code }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try { await navigator.clipboard.writeText(code); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap', justifyContent: 'center' }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', backgroundColor: 'var(--color-cream-surface)', border: '2px dashed var(--color-warm-accent)', borderRadius: 'var(--radius-md)', padding: '0.75rem 1.5rem' }}>
        <Tag size={18} color="var(--color-warm-accent)" />
        <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-primary-chocolate)', letterSpacing: '0.1em', fontFamily: 'monospace' }}>
          {code}
        </span>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          padding: '0.625rem 1rem', borderRadius: 'var(--radius-sm)',
          border: `1px solid ${copied ? 'var(--color-success)' : 'var(--color-warm-accent)'}`,
          backgroundColor: copied ? 'var(--color-success-bg)' : 'var(--color-white)',
          color: copied ? 'var(--color-success)' : 'var(--color-warm-accent)',
          fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer',
        }}
      >
        {copied ? <><Check size={15} /> Copied!</> : <><Copy size={15} /> Copy Code</>}
      </button>
    </div>
  );
}

export default function OfferLandingPage() {
  const { offerId } = useParams();
  const [loading, setLoading] = useState(true);
  const [offer, setOffer] = useState(null);

  useEffect(() => {
    if (!offerId) { setLoading(false); return; }
    offerService.getOfferById(offerId).then((o) => {
      setOffer(o);
      setLoading(false);
    });
  }, [offerId]);

  if (loading) {
    return <PageContainer><LoadingSpinner fullPage message="Loading offer…" /></PageContainer>;
  }

  if (!offer) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '4rem 1.25rem', textAlign: 'center', maxWidth: '560px' }}>
          <XCircle size={56} color="var(--color-error)" style={{ margin: '0 auto 1.25rem', display: 'block' }} />
          <h1 style={{ fontSize: '1.75rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.75rem' }}>Offer Not Found</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '2rem', lineHeight: 1.6 }}>
            This offer link is not valid or the campaign has ended.
          </p>
          <Button to="/offers" variant="primary" icon={ShoppingBag}>View All Offers</Button>
        </div>
      </PageContainer>
    );
  }

  const status = offerService.getOfferStatus(offer);
  const isExpired = status === 'expired' || offer.customerStatus?.status === 'EXPIRED';
  const isUpcoming = status === 'upcoming';
  const isInactive = status === 'inactive' || offer.customerStatus?.status === 'INACTIVE';
  const isUsed = offer.customerStatus?.isUsed || offer.customerStatus?.status === 'CAMPAIGN_RESTRICTED';

  const cardStyle = {
    backgroundColor: 'var(--color-white)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    padding: '1.5rem',
    boxShadow: 'var(--shadow-sm)',
    marginBottom: '1.5rem',
  };

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '680px' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <span style={{ display: 'inline-block', backgroundColor: 'var(--color-warm-accent)', color: '#fff', borderRadius: 'var(--radius-full)', padding: '4px 16px', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1.25rem' }}>
            {offer.badge}
          </span>
          <h1 style={{ fontSize: '1.875rem', color: 'var(--color-primary-chocolate)', lineHeight: 1.25, marginBottom: '0.75rem' }}>
            {offer.title}
          </h1>
          {offer.description && (
            <p style={{ color: 'var(--color-text-secondary)', lineHeight: 1.65, fontSize: '0.9375rem', maxWidth: '480px', margin: '0 auto' }}>
              {offer.description}
            </p>
          )}
        </div>

        {/* Offer highlight box */}
        <div style={{ ...cardStyle, background: 'linear-gradient(135deg, var(--color-primary-chocolate) 0%, var(--color-medium-brown, #3d2314) 100%)', border: 'none', color: '#fff', textAlign: 'center' }}>
          <Gift size={32} style={{ margin: '0 auto 0.75rem', display: 'block', opacity: 0.9 }} />
          <p style={{ fontSize: '2.5rem', fontWeight: 900, margin: '0 0 0.25rem', letterSpacing: '-0.02em', color: '#DDB892' }}>
            {offer.discount}
          </p>
          {offer.minOrderValue > 0 && (
            <p style={{ fontSize: '0.875rem', opacity: 0.8, margin: '0 0 0.5rem' }}>
              Min. order: {formatINR(offer.minOrderValue)}
              {offer.maxDiscount > 0 && ` | Max savings: ${formatINR(offer.maxDiscount)}`}
            </p>
          )}
          {offer.validUntil && (
            <p style={{ fontSize: '0.75rem', opacity: 0.65, margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}>
              <Clock size={13} /> Valid until {formatDate(offer.validUntil)}
            </p>
          )}
        </div>

        {/* Status / Code section */}
        <div style={cardStyle}>
          {isExpired && (
            <div style={{ textAlign: 'center' }}>
              <Clock size={40} color="var(--color-text-muted)" style={{ marginBottom: '0.75rem' }} />
              <h2 style={{ fontSize: '1.125rem', color: 'var(--color-text-primary)', marginBottom: '0.5rem' }}>Offer Expired</h2>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>This offer expired on {formatDate(offer.validUntil)}.</p>
              <Button to="/offers" variant="primary">View Current Offers</Button>
            </div>
          )}

          {!isExpired && isUpcoming && (
            <div style={{ textAlign: 'center' }}>
              <Clock size={40} color="var(--color-warning)" style={{ marginBottom: '0.75rem' }} />
              <h2 style={{ fontSize: '1.125rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem' }}>Upcoming Offer</h2>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>This offer starts on <strong>{formatDate(offer.validFrom)}</strong>.</p>
            </div>
          )}

          {!isExpired && !isUpcoming && isInactive && (
            <div style={{ textAlign: 'center' }}>
              <AlertTriangle size={40} color="var(--color-text-muted)" style={{ marginBottom: '0.75rem' }} />
              <h2 style={{ fontSize: '1.125rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Offer Inactive</h2>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>This promotional offer is currently inactive.</p>
            </div>
          )}

          {!isExpired && !isUpcoming && !isInactive && isUsed && (
            <div style={{ textAlign: 'center' }}>
              <Check size={40} color="var(--color-text-muted)" style={{ marginBottom: '0.75rem' }} />
              <h2 style={{ fontSize: '1.125rem', color: 'var(--color-text-secondary)', marginBottom: '0.5rem' }}>Already Used</h2>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>You have already redeemed this coupon.</p>
            </div>
          )}

          {!isExpired && !isUpcoming && !isInactive && !isUsed && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem', textAlign: 'center' }}>
              <div>
                <h2 style={{ fontSize: '1.125rem', color: 'var(--color-primary-chocolate)', margin: '0 0 0.375rem' }}>Your Coupon Code</h2>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0 }}>
                  Copy this code and apply it at checkout.
                </p>
              </div>
              <CopyCodeButton code={offer.couponCode || offer.code} />
              <Button to="/cart" variant="primary" size="lg" icon={ShoppingBag}>
                Shop Now &amp; Apply Code
              </Button>
            </div>
          )}
        </div>

        {/* Terms */}
        {offer.terms?.length > 0 && (
          <div style={cardStyle}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '0.875rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Info size={15} /> Terms &amp; Conditions
            </h3>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {offer.terms.map((term, i) => (
                <li key={i} style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.55 }}>{term}</li>
              ))}
              {offer.validUntil && (
                <li style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.55 }}>
                  Valid until {formatDate(offer.validUntil)}.
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
