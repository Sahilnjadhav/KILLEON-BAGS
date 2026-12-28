import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ArrowRight } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';

const ARTICLES = [
  {
    id: 1,
    title: 'How to Select the Perfect Ergonomic School Backpack for Growing Kids',
    date: 'October 12, 2026',
    category: 'Guides & Health',
    excerpt: 'Learn the orthopedic guidelines for strap width, lumbar padding, and weight distribution to protect spine posture.',
    imageUrl: 'https://images.unsplash.com/photo-1577733966973-d680bffd2e80?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 2,
    title: 'The Art of Leather Preservation: Conditioning & Weatherproofing Tips',
    date: 'September 28, 2026',
    category: 'Craftsmanship',
    excerpt: 'Discover simple routines to keep full-grain and vegan leathers supple, scratch-resistant, and glossy for years.',
    imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 3,
    title: 'Cabin Trolley vs Weekender Duffel: Which is Best for 3-Day Business Trips?',
    date: 'September 14, 2026',
    category: 'Travel Advice',
    excerpt: 'Comparing mobility, packing volume, suit wrinkle prevention, and overhead bin compliance.',
    imageUrl: 'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?auto=format&fit=crop&w=600&q=80',
  },
];

export default function BlogPage() {
  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Leather & Bag Craft Blog' }]} />

        <SectionHeading
          subtitle="Atelier Journal"
          title="Leather Care & Travel Guides"
          description="Insights, buying advice, and maintenance tips written by our bag designers and artisans."
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2rem',
            marginTop: '2rem',
          }}
        >
          {ARTICLES.map((art) => (
            <article
              key={art.id}
              style={{
                backgroundColor: 'var(--color-white)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ width: '100%', aspectRatio: '16 / 10', overflow: 'hidden' }}>
                <img
                  src={art.imageUrl}
                  alt={art.title}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80';
                  }}
                />
              </div>

              <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '0.75rem' }}>
                  <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700, textTransform: 'uppercase' }}>
                    {art.category}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={12} />
                    {art.date}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.125rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.75rem', lineHeight: 1.4 }}>
                  {art.title}
                </h3>

                <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                  {art.excerpt}
                </p>

                <div style={{ marginTop: 'auto' }}>
                  <Link
                    to="/shop"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      color: 'var(--color-warm-accent)',
                    }}
                  >
                    <span>Explore Recommended Bags</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
