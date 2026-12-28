import React from 'react';
import {
  Briefcase,
  Laptop,
  Compass,
  Luggage,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useApp } from '../context/AppContext';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_ABOUT_CONTENT } from '../data/cmsDefaults';

export default function AboutPage() {
  const { brand } = useApp();
  const { content: about, loading } = useCmsContent('about', INITIAL_ABOUT_CONTENT);

  if (loading) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Loading About page..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'About KILLEON BAGS' }]} />

        <div style={{ maxWidth: '880px', margin: '0 auto' }}>
          <SectionHeading
            subtitle={about.subtitle || 'The Atelier Story'}
            title={about.title || `Precision Carry Goods: The Story of ${brand.name}`}
            description={about.description || ''}
            align="center"
          />

          {/* Hero Banner Image */}
          {about.heroImage && (
            <div
              style={{
                width: '100%',
                aspectRatio: '16 / 9',
                borderRadius: 'var(--radius-xl)',
                overflow: 'hidden',
                margin: '2rem 0',
                backgroundColor: 'var(--color-primary-chocolate)',
                boxShadow: 'var(--shadow-md)',
                position: 'relative',
              }}
            >
              <img
                src={about.heroImage}
                alt="KILLEON Handcrafted Executive Bags Workshop"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              {about.heroCaption && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(to top, rgba(36,23,16,0.6) 0%, transparent 60%)',
                    display: 'flex',
                    alignItems: 'flex-end',
                    padding: '2rem',
                  }}
                >
                  <p style={{ color: '#fff', fontSize: '1rem', fontWeight: 600, margin: 0, textShadow: '0 2px 4px rgba(0,0,0,0.4)' }}>
                    {about.heroCaption}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Story Paragraphs */}
          {Array.isArray(about.storyParagraphs) && about.storyParagraphs.length > 0 && (
            <div
              style={{
                fontSize: '1.0625rem',
                lineHeight: 1.85,
                color: 'var(--color-text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.5rem',
              }}
            >
              {about.storyParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          )}

          {/* Craftsmanship Highlights */}
          {Array.isArray(about.craftsmanshipHighlights) && about.craftsmanshipHighlights.length > 0 && (
            <div
              style={{
                backgroundColor: 'var(--color-cream-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
                padding: '2.5rem 2rem',
                margin: '3rem 0',
              }}
            >
              <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', marginBottom: '1rem' }}>
                {about.signatureSilhouettesTitle || 'Our Craftsmanship Benchmarks'}
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
                {about.craftsmanshipHighlights.map((item) => (
                  <div key={item.id || item.title}>
                    <h4 style={{ fontSize: '0.9375rem', color: 'var(--color-warm-accent)', marginBottom: '0.35rem' }}>
                      {item.title}
                    </h4>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: 0 }}>
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ textAlign: 'center', marginTop: '3rem' }}>
            <Button to="/shop" variant="primary" size="lg">
              Explore All Handcrafted Bags
            </Button>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
