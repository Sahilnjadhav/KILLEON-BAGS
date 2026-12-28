import React from 'react';
import { RotateCcw, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_RETURN_CONTENT } from '../data/cmsDefaults';

export default function ReturnPolicyPage() {
  const { content: ret, loading } = useCmsContent('return', INITIAL_RETURN_CONTENT);

  if (loading) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Loading Return Policy..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '840px' }}>
        <Breadcrumbs items={[{ label: 'Return & Refund Policy' }]} />

        {ret.draftDisclaimer && (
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
              <strong>DRAFT POLICY FOR REVIEW:</strong> {ret.draftDisclaimer}
            </div>
          </div>
        )}

        <SectionHeading
          subtitle={ret.subtitle || 'Customer Assurance & Satisfaction'}
          title={ret.title || 'Return & Refund Policy'}
          description={ret.description || ''}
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
          {/* Key metrics highlight */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '1.25rem',
              backgroundColor: 'var(--color-cream-surface)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
            }}
          >
            <RotateCcw size={28} color="var(--color-warm-accent)" style={{ flexShrink: 0 }} />
            <div>
              <h4 style={{ fontSize: '1rem', color: 'var(--color-primary-chocolate)', margin: '0 0 4px' }}>
                {ret.returnWindowDays || 7}-Day Easy Returns & Exchanges
              </h4>
              <p style={{ margin: 0, fontSize: '0.875rem' }}>
                Refunds processed in {ret.refundProcessingDays || '5 to 7 business days'} to your {ret.refundMode || 'original payment source'}.
              </p>
            </div>
          </div>

          {/* Accepted conditions */}
          {Array.isArray(ret.acceptedConditions) && ret.acceptedConditions.length > 0 && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.75rem' }}>
                Accepted Return Conditions
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {ret.acceptedConditions.map((cond, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <CheckCircle2 size={18} color="var(--color-success)" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span style={{ fontSize: '0.9rem' }}>{cond}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rejected conditions */}
          {Array.isArray(ret.rejectedConditions) && ret.rejectedConditions.length > 0 && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.75rem' }}>
                Non-Returnable Situations
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {ret.rejectedConditions.map((cond, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <XCircle size={18} color="var(--color-error)" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span style={{ fontSize: '0.9rem' }}>{cond}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Return process instructions */}
          {ret.customerInstructions && (
            <div>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.5rem' }}>
                How to Initiate a Return
              </h3>
              <p>{ret.customerInstructions}</p>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
