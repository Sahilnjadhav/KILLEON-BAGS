import React from 'react';
import { Truck, ShieldCheck, Clock, AlertTriangle } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_SHIPPING_CONTENT } from '../data/cmsDefaults';

export default function ShippingPolicyPage() {
  const { content: shipping, loading } = useCmsContent('shipping', INITIAL_SHIPPING_CONTENT);

  if (loading) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Loading Shipping Policy..." />
      </PageContainer>
    );
  }

  const freeThreshold = Number(shipping.freeShippingThreshold) || 1999;
  const flatFee = Number(shipping.flatShippingFee) || 199;
  const metroTime = shipping.estimatedDeliveryMetro || '2 to 4 business days';
  const regionalTime = shipping.estimatedDeliveryRegional || '4 to 6 business days';

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '840px' }}>
        <Breadcrumbs items={[{ label: 'Shipping & Delivery Policy' }]} />

        {shipping.draftDisclaimer && (
          <div
            role="note"
            style={{
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid #f4c97a',
              borderRadius: 'var(--radius-md)',
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '12px',
              marginTop: '1.5rem',
              marginBottom: '2rem',
            }}
          >
            <AlertTriangle size={20} color="var(--color-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-primary)', lineHeight: 1.5 }}>
              <strong>DRAFT POLICY FOR REVIEW:</strong> {shipping.draftDisclaimer}
            </div>
          </div>
        )}

        <SectionHeading
          subtitle={shipping.subtitle || 'Pan-India Logistics & Dispatch'}
          title={shipping.title || 'Shipping & Delivery Policy'}
          description={shipping.description || ''}
        />

        <div
          style={{
            backgroundColor: 'var(--color-white)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-xl)',
            padding: '2.5rem 2rem',
            fontSize: '0.9375rem',
            lineHeight: 1.8,
            color: 'var(--color-text-secondary)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.75rem',
            marginTop: '1.5rem',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          {/* Quick Metrics Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div style={{ backgroundColor: 'var(--color-cream-surface)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
              <Truck size={22} color="var(--color-warm-accent)" style={{ marginBottom: '0.5rem' }} />
              <h4 style={{ fontSize: '0.9375rem', margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                Free Shipping Above ₹{freeThreshold.toLocaleString('en-IN')}
              </h4>
              <p style={{ fontSize: '0.8125rem', margin: 0, lineHeight: 1.5 }}>
                Orders under ₹{freeThreshold.toLocaleString('en-IN')} incur a flat fee of ₹{flatFee} across all serviceable Indian pincodes.
              </p>
            </div>
            <div style={{ backgroundColor: 'var(--color-cream-surface)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
              <Clock size={22} color="var(--color-warm-accent)" style={{ marginBottom: '0.5rem' }} />
              <h4 style={{ fontSize: '0.9375rem', margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                {metroTime} (Metro)
              </h4>
              <p style={{ fontSize: '0.8125rem', margin: 0, lineHeight: 1.5 }}>
                Regional destinations: {regionalTime}.
              </p>
            </div>
            {shipping.insuranceText && (
              <div style={{ backgroundColor: 'var(--color-cream-surface)', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                <ShieldCheck size={22} color="var(--color-warm-accent)" style={{ marginBottom: '0.5rem' }} />
                <h4 style={{ fontSize: '0.9375rem', margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                  Transit Insurance
                </h4>
                <p style={{ fontSize: '0.8125rem', margin: 0, lineHeight: 1.5 }}>
                  {shipping.insuranceText}
                </p>
              </div>
            )}
          </div>

          {/* Dispatch time */}
          {shipping.dispatchTime && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.5rem' }}>
                Order Processing &amp; Dispatch
              </h3>
              <p>{shipping.dispatchTime} from order confirmation.</p>
            </div>
          )}

          {/* Carriers */}
          {shipping.carrierPartners && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.5rem' }}>
                Courier Partners
              </h3>
              <p>{shipping.carrierPartners}</p>
            </div>
          )}

          {/* COD */}
          {shipping.codAvailable && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.5rem' }}>
                Cash on Delivery (COD)
              </h3>
              <p>
                Cash on Delivery is available on orders up to ₹{Number(shipping.codMaxLimit || 10000).toLocaleString('en-IN')}.
                {shipping.codFee ? ` A COD handling fee of ₹${shipping.codFee} applies.` : ''}
              </p>
            </div>
          )}

          {/* Delivery regions */}
          {Array.isArray(shipping.regions) && shipping.regions.filter((r) => r.active).length > 0 && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.75rem' }}>
                Delivery Timelines by Region
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {shipping.regions.filter((r) => r.active).map((region) => (
                  <div
                    key={region.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      padding: '0.75rem 1rem',
                      backgroundColor: 'var(--color-cream-surface)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border)',
                      gap: '1rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ flex: 1, fontSize: '0.875rem' }}>{region.name}</span>
                    <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-warm-accent)', whiteSpace: 'nowrap' }}>
                      {region.estimate}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Packaging */}
          {shipping.packagingInstructions && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.5rem' }}>
                Packaging &amp; Handling
              </h3>
              <p>{shipping.packagingInstructions}</p>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
