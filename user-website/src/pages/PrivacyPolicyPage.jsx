import React from 'react';
import { AlertTriangle } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_PRIVACY_CONTENT } from '../data/cmsDefaults';

export default function PrivacyPolicyPage() {
  const { content: privacy, loading } = useCmsContent('privacy', INITIAL_PRIVACY_CONTENT);

  if (loading) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Loading Privacy Policy..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '840px' }}>
        <Breadcrumbs items={[{ label: 'Privacy Policy' }]} />

        {/* Draft notice — only shown if content has draftDisclaimer */}
        {privacy.draftDisclaimer && (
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
              <strong>DRAFT CONTENT FOR REVIEW:</strong> {privacy.draftDisclaimer}
            </div>
          </div>
        )}

        <SectionHeading
          subtitle={privacy.subtitle || 'Data Protection & Privacy Standards'}
          title={privacy.title || 'Privacy Policy'}
          description={privacy.description || ''}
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
          {Array.isArray(privacy.sections) && privacy.sections.map((section) => (
            <div key={section.id || section.heading}>
              <h3 style={{ color: 'var(--color-primary-chocolate)', fontSize: '1.15rem', marginBottom: '0.5rem' }}>
                {section.heading}
              </h3>
              <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{section.content}</p>
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
