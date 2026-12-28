/**
 * QR Offer Claim Page — KILLEON BAGS Customer Website
 * Route: /offer/claim/:token
 *
 * Flow:
 * 1. Read :token from URL
 * 2. Call GET /api/offer/claim/:token (validates token + returns offer info)
 * 3. Display offer details
 * 4. Customer clicks "Get My Coupon" → POST /api/coupons/claim
 * 5. Show coupon code with copy button
 * 6. Track analytics (scan + view on load, claim on action)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Tag, Copy, Check, ShoppingBag, XCircle, Clock, Info, Gift,
  AlertTriangle, ChevronRight, Sparkles, Shield, RotateCcw,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { api, getGuestId } from '../services/api';
import { formatINR } from '../utils/currency';

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return dateStr; }
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// ─── Copy Button ─────────────────────────────────────────────────────────────

function CopyCodeButton({ code, onCopy }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const el = document.createElement('textarea');
      el.value = code;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    onCopy?.();
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
      {/* Code display */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        backgroundColor: 'var(--color-cream-surface)',
        border: '2px dashed var(--color-warm-accent)',
        borderRadius: 'var(--radius-md)',
        padding: '0.875rem 1.75rem',
      }}>
        <Tag size={20} color="var(--color-warm-accent)" />
        <span style={{
          fontSize: '1.375rem',
          fontWeight: 900,
          color: 'var(--color-primary-chocolate)',
          letterSpacing: '0.12em',
          fontFamily: 'monospace',
        }}>
          {code}
        </span>
      </div>

      {/* Copy button */}
      <button
        type="button"
        onClick={handleCopy}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          padding: '0.7rem 1.5rem',
          borderRadius: 'var(--radius-sm)',
          border: `1.5px solid ${copied ? 'var(--color-success)' : 'var(--color-warm-accent)'}`,
          backgroundColor: copied ? 'var(--color-success-bg)' : 'var(--color-white)',
          color: copied ? 'var(--color-success)' : 'var(--color-warm-accent)',
          fontSize: '0.9375rem',
          fontWeight: 700,
          cursor: 'pointer',
          transition: 'all 0.2s',
          letterSpacing: '0.02em',
        }}
      >
        {copied
          ? <><Check size={16} /> Code Copied!</>
          : <><Copy size={16} /> Copy Coupon Code</>}
      </button>

      {/* Instructions */}
      <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', textAlign: 'center', margin: 0, maxWidth: '340px', lineHeight: 1.5 }}>
        Apply this code at checkout to redeem your discount. The code is saved to your browser session.
      </p>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function QROfferClaimPage() {
  const { token } = useParams();
  const guestId = getGuestId();

  // Phase 1: Scan validation
  const [scanLoading, setScanLoading] = useState(true);
  const [scanError, setScanError] = useState(null);
  const [offer, setOffer] = useState(null);
  const [canClaim, setCanClaim] = useState(false);
  const [inactiveReason, setInactiveReason] = useState('');

  // Phase 2: Coupon claim
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimedCoupon, setClaimedCoupon] = useState(null);
  const [customerStatus, setCustomerStatus] = useState('AVAILABLE');
  const [claimError, setClaimError] = useState('');
  const [copiedToAnalytics, setCopiedToAnalytics] = useState(false);

  // ── Step 1: Validate QR token on mount ──────────────────────────────────────
  useEffect(() => {
    if (!token) {
      setScanError('No QR token provided.');
      setScanLoading(false);
      return;
    }

    setScanLoading(true);
    api.get(`/offer/claim/${token}`)
      .then((res) => {
        setOffer(res.offer || null);
        setCanClaim(res.canClaim === true);
        setInactiveReason(res.message || '');
        setCustomerStatus(res.customerStatus || (res.canClaim ? 'AVAILABLE' : 'INACTIVE'));
        if (res.existingCoupon) {
          setClaimedCoupon(res.existingCoupon);
        }
      })
      .catch((err) => {
        setScanError(err.message || 'Invalid or expired QR code.');
      })
      .finally(() => setScanLoading(false));
  }, [token]);

  // ── Step 2: Claim coupon ─────────────────────────────────────────────────────
  const handleClaim = useCallback(async () => {
    if (claimLoading || !canClaim) return;
    setClaimLoading(true);
    setClaimError('');
    try {
      const data = await api.post('/coupons/claim', { token, guestSessionId: guestId });
      setClaimedCoupon(data.coupon);
      setCustomerStatus(data.alreadyClaimed ? 'ALREADY_CLAIMED' : (data.status || 'CLAIMED'));
    } catch (err) {
      const data = err.data || {};
      if (data.alreadyUsed) {
        setCustomerStatus('ALREADY_USED');
        setCanClaim(false);
        setClaimedCoupon(data.coupon || null);
      } else if (data.alreadyClaimed && data.coupon?.couponCode) {
        setCustomerStatus('ALREADY_CLAIMED');
        setClaimedCoupon(data.coupon);
      } else {
        setClaimError(err.message || 'Failed to claim coupon. Please try again.');
      }
    } finally {
      setClaimLoading(false);
    }
  }, [token, guestId, canClaim, claimLoading]);

  // Track copy to analytics
  const handleCodeCopied = useCallback(async () => {
    if (!offer || copiedToAnalytics || !claimedCoupon?.couponCode) return;
    setCopiedToAnalytics(true);
    try {
      await api.post('/coupons/apply', { code: claimedCoupon.couponCode, guestSessionId: guestId });
    } catch {}
  }, [offer, guestId, claimedCoupon, copiedToAnalytics]);

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (scanLoading) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Validating your QR offer…" />
      </PageContainer>
    );
  }

  // ── Invalid token ────────────────────────────────────────────────────────────
  if (scanError || !offer) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '4rem 1.25rem', textAlign: 'center', maxWidth: '560px' }}>
          <XCircle size={56} color="var(--color-error)" style={{ margin: '0 auto 1.25rem', display: 'block' }} />
          <h1 style={{ fontSize: '1.75rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.75rem' }}>
            Invalid QR Code
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '2rem', lineHeight: 1.6 }}>
            {scanError || 'The QR code you scanned is not valid. It may have expired or the link is incorrect.'}
          </p>
          <Button to="/shop" variant="primary" icon={ShoppingBag}>Browse All Bags</Button>
        </div>
      </PageContainer>
    );
  }

  const daysLeft = daysUntil(offer.expiryDate);
  const remaining = offer.remaining ?? null;
  const discountText = (() => {
    const type = (offer.discountType || '').toUpperCase();
    const val = offer.discountValue || 0;
    if (type === 'PERCENTAGE') return `${val}% OFF`;
    if (type === 'FIXED') return `₹${val} OFF`;
    return 'Free Shipping';
  })();

  const cardStyle = {
    backgroundColor: 'var(--color-white)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    padding: '1.5rem',
    boxShadow: 'var(--shadow-sm)',
    marginBottom: '1.25rem',
  };

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '640px' }}>

        {/* Brand bar */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: 'var(--color-warm-accent)',
            color: '#fff',
            borderRadius: 'var(--radius-full)',
            padding: '5px 18px',
            fontSize: '0.6875rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
          }}>
            <Sparkles size={12} /> KILLEON BAGS PRIVILEGE PASS
          </span>
        </div>

        {/* Banner image */}
        {offer.bannerImage && (
          <div style={{
            width: '100%',
            aspectRatio: '16/6',
            borderRadius: 'var(--radius-xl)',
            overflow: 'hidden',
            marginBottom: '1.5rem',
            boxShadow: 'var(--shadow-md)',
          }}>
            <img src={offer.bannerImage} alt={offer.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        )}

        {/* Offer highlight */}
        <div style={{
          background: 'linear-gradient(135deg, var(--color-primary-chocolate) 0%, #2A170B 100%)',
          borderRadius: 'var(--radius-xl)',
          padding: 'clamp(1.5rem, 4vw, 2.5rem)',
          color: '#fff',
          textAlign: 'center',
          marginBottom: '1.5rem',
          boxShadow: 'var(--shadow-lg)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Ambient glow */}
          <div style={{ position: 'absolute', top: '-30px', right: '-30px', width: '120px', height: '120px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(167,123,90,0.4) 0%, transparent 70%)', pointerEvents: 'none' }} />

          <div style={{ fontSize: '0.75rem', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.65)', marginBottom: '0.5rem' }}>
            {offer.campaignName || 'Exclusive Offer'}
          </div>

          <h1 style={{ fontSize: 'clamp(2rem, 6vw, 3rem)', fontWeight: 900, margin: '0 0 0.5rem', color: '#DDB892', letterSpacing: '-0.02em' }}>
            {discountText}
          </h1>

          <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: '0 0 0.75rem', color: '#fff' }}>
            {offer.title}
          </h2>

          {offer.description && (
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '0.9rem', margin: '0 0 1rem', maxWidth: '460px', marginLeft: 'auto', marginRight: 'auto', lineHeight: 1.6 }}>
              {offer.description}
            </p>
          )}

          {/* Key stats */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.8125rem' }}>
            {offer.minOrderValue > 0 && (
              <div style={{ color: 'rgba(255,255,255,0.75)' }}>
                Min. Order: <strong style={{ color: '#fff' }}>{formatINR(offer.minOrderValue)}</strong>
              </div>
            )}
            {offer.maxDiscount > 0 && (
              <div style={{ color: 'rgba(255,255,255,0.75)' }}>
                Max. Savings: <strong style={{ color: '#fff' }}>{formatINR(offer.maxDiscount)}</strong>
              </div>
            )}
            {offer.expiryDate && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: daysLeft !== null && daysLeft <= 3 ? '#FFA07A' : 'rgba(255,255,255,0.75)' }}>
                <Clock size={13} />
                {daysLeft !== null && daysLeft <= 0
                  ? <strong style={{ color: '#FF8888' }}>Expired</strong>
                  : daysLeft !== null && daysLeft <= 7
                    ? <strong style={{ color: '#FFA07A' }}>Expires in {daysLeft} day{daysLeft !== 1 ? 's' : ''}</strong>
                    : <span>Valid until <strong style={{ color: '#fff' }}>{formatDate(offer.expiryDate)}</strong></span>
                }
              </div>
            )}
            {remaining !== null && remaining > 0 && remaining <= 20 && (
              <div style={{ color: '#FFA07A' }}>
                <strong>Only {remaining} coupons left!</strong>
              </div>
            )}
          </div>
        </div>

        {/* Claim section */}
        <div style={cardStyle}>
          {/* Status badge */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
            <span style={{
              fontSize: '0.6875rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: customerStatus === 'ALREADY_USED' || customerStatus === 'USED'
                ? '#F3F4F6'
                : customerStatus === 'EXPIRED'
                  ? '#FEE2E2'
                  : customerStatus === 'INACTIVE'
                    ? '#F3F4F6'
                    : 'var(--color-success-bg)',
              color: customerStatus === 'ALREADY_USED' || customerStatus === 'USED'
                ? '#6B7280'
                : customerStatus === 'EXPIRED'
                  ? '#DC2626'
                  : customerStatus === 'INACTIVE'
                    ? '#6B7280'
                    : 'var(--color-success)',
            }}>
              Status: {customerStatus.replace('_', ' ')}
            </span>
          </div>

          {/* Already redeemed / used */}
          {(customerStatus === 'ALREADY_USED' || customerStatus === 'USED') && (
            <div style={{ textAlign: 'center', padding: '0.5rem' }}>
              <Check size={40} color="var(--color-text-muted)" style={{ marginBottom: '0.75rem' }} />
              <h3 style={{ color: 'var(--color-text-primary)', marginBottom: '0.5rem' }}>Coupon Already Used</h3>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                {claimedCoupon?.couponCode ? `Your code (${claimedCoupon.couponCode}) has already been redeemed.` : 'You have already redeemed your coupon for this campaign.'}
              </p>
              <Button to="/shop" variant="primary" size="md">Browse Bags</Button>
            </div>
          )}

          {/* Campaign inactive / expired */}
          {!canClaim && customerStatus !== 'ALREADY_USED' && customerStatus !== 'USED' && (
            <div style={{ textAlign: 'center', padding: '0.5rem' }}>
              {(offer.campaignStatus || '').toUpperCase() === 'EXPIRED' || (remaining !== null && remaining <= 0) ? (
                <>
                  <Clock size={40} color="var(--color-text-muted)" style={{ marginBottom: '0.75rem' }} />
                  <h3 style={{ color: 'var(--color-text-primary)', marginBottom: '0.5rem' }}>Campaign Ended</h3>
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{inactiveReason}</p>
                  <Button to="/offers" variant="primary" size="md" style={{ marginTop: '1rem' }}>View Other Offers</Button>
                </>
              ) : (
                <>
                  <AlertTriangle size={40} color="var(--color-warning)" style={{ marginBottom: '0.75rem' }} />
                  <h3 style={{ color: 'var(--color-text-primary)', marginBottom: '0.5rem' }}>Offer Unavailable</h3>
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>{inactiveReason}</p>
                  <Button to="/shop" variant="secondary" size="md" style={{ marginTop: '1rem' }}>Browse Bags</Button>
                </>
              )}
            </div>
          )}

          {/* Coupon claimed / already claimed — show code */}
          {canClaim && claimedCoupon && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem', textAlign: 'center' }}>
              <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: 'var(--color-success-bg)', border: '2px solid var(--color-success-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Check size={28} color="var(--color-success)" strokeWidth={2.5} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: 'var(--color-success)', margin: '0 0 0.375rem' }}>
                  {customerStatus === 'ALREADY_CLAIMED' ? 'Already Claimed — Your Coupon is Ready!' : 'Your Coupon is Ready!'}
                </h3>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0 }}>
                  Copy the code below and apply it at checkout.
                </p>
              </div>

              <CopyCodeButton code={claimedCoupon.couponCode} onCopy={handleCodeCopied} />

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <Button to="/shop" variant="secondary" size="md">Browse Bags</Button>
                <Button to="/cart" variant="primary" size="md" icon={ShoppingBag}>Go to Cart</Button>
              </div>
            </div>
          )}

          {/* Claim error */}
          {canClaim && !claimedCoupon && claimError && (
            <div style={{ textAlign: 'center', padding: '0.5rem' }}>
              <AlertTriangle size={36} color="var(--color-error)" style={{ marginBottom: '0.75rem' }} />
              <p style={{ color: 'var(--color-error)', fontWeight: 700, marginBottom: '0.5rem' }}>Unable to Claim</p>
              <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>{claimError}</p>
              <button
                type="button"
                onClick={() => setClaimError('')}
                className="btn btn-secondary btn-sm"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Ready to claim */}
          {canClaim && !claimedCoupon && !claimError && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem', textAlign: 'center', padding: '0.5rem' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', backgroundColor: 'var(--color-cream-bg)', border: '2px solid var(--color-warm-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Gift size={28} color="var(--color-warm-accent)" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.125rem', color: 'var(--color-primary-chocolate)', margin: '0 0 0.375rem' }}>
                  Claim Your Exclusive Coupon
                </h3>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: 0, lineHeight: 1.5 }}>
                  Tap the button below to get your personal discount code. Use it at checkout to save on your order.
                </p>
              </div>

              <button
                type="button"
                onClick={handleClaim}
                disabled={claimLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '0.875rem 2.5rem',
                  borderRadius: 'var(--radius-sm)',
                  border: 'none',
                  backgroundColor: 'var(--color-primary-chocolate)',
                  color: '#fff',
                  fontSize: '1rem',
                  fontWeight: 700,
                  cursor: claimLoading ? 'wait' : 'pointer',
                  opacity: claimLoading ? 0.75 : 1,
                  transition: 'all 0.2s',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {claimLoading ? (
                  <><RotateCcw size={18} style={{ animation: 'spin 1s linear infinite' }} /> Generating…</>
                ) : (
                  <><Gift size={18} /> Get My Coupon</>
                )}
              </button>

              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0 }}>
                Scanning does not automatically use your coupon. You must apply it at checkout.
              </p>
            </div>
          )}
        </div>

        {/* Terms */}
        {Array.isArray(offer.termsAndConditions) && offer.termsAndConditions.length > 0 && (
          <div style={cardStyle}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '0.875rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Info size={15} /> Terms & Conditions
            </h3>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {offer.termsAndConditions.map((term, i) => (
                <li key={i} style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.55 }}>{term}</li>
              ))}
              {offer.expiryDate && (
                <li style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.55 }}>
                  Offer valid until {formatDate(offer.expiryDate)}.
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Trust bar */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', flexWrap: 'wrap', fontSize: '0.75rem', color: 'var(--color-text-muted)', paddingTop: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Shield size={13} color="var(--color-success)" /> Secure Checkout
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <RotateCcw size={13} color="var(--color-warm-accent)" /> 7-Day Easy Returns
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Tag size={13} color="var(--color-warm-accent)" /> Valid at Checkout
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
