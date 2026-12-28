import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Home,
  Briefcase,
  Laptop,
  Compass,
  Luggage,
  HelpCircle,
  ArrowRight,
  Search,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';

export default function NotFoundPage() {
  const popularCategories = [
    { label: 'Office Bags', path: '/categories/office-bags', icon: Briefcase },
    { label: 'Laptop Bags', path: '/categories/laptop-bags', icon: Laptop },
    { label: 'Business Briefcases', path: '/categories/business-briefcases', icon: Briefcase },
    { label: 'Executive Backpacks', path: '/categories/backpacks', icon: Compass },
    { label: 'Travel Bags', path: '/categories/travel-bags', icon: Luggage },
  ];

  return (
    <PageContainer>
      <div
        className="container"
        style={{
          padding: '4rem 1.25rem 6rem',
          textAlign: 'center',
          maxWidth: '740px',
        }}
      >
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 800,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: 'var(--color-warm-accent)',
            display: 'block',
            marginBottom: '0.5rem',
          }}
        >
          Error 404 • Page Not Found
        </span>

        <h1
          style={{
            fontSize: '2.5rem',
            fontFamily: 'var(--font-heading)',
            color: 'var(--color-primary-chocolate)',
            marginBottom: '1rem',
            lineHeight: 1.15,
          }}
        >
          This Carry Silhouette Could Not Be Found
        </h1>

        <p
          style={{
            fontSize: '1rem',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.65,
            marginBottom: '2.5rem',
            maxWidth: '540px',
            margin: '0 auto 2.5rem',
          }}
        >
          The page or product link you requested may have moved, been renamed, or is currently undergoing seasonal catalog updates.
        </p>

        {/* Primary Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '3.5rem' }}>
          <Button to="/" variant="primary" icon={Home} size="lg">
            Return to Homepage
          </Button>
          <Button to="/shop" variant="secondary" icon={ShoppingBag} size="lg">
            Browse All Bags
          </Button>
          <Button to="/search" variant="secondary" icon={Search} size="lg">
            Search Catalog
          </Button>
        </div>

        {/* Quick Recovery Category Links */}
        <div
          style={{
            backgroundColor: 'var(--color-white)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-xl)',
            padding: '2rem 1.5rem',
            boxShadow: 'var(--shadow-sm)',
            textAlign: 'left',
          }}
        >
          <p
            style={{
              fontSize: '0.8125rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--color-warm-accent)',
              marginBottom: '1rem',
              textAlign: 'center',
            }}
          >
            Explore Popular Collections Instead
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '0.875rem',
            }}
          >
            {popularCategories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.path}
                  to={cat.path}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.875rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-cream-surface)',
                    border: '1px solid var(--color-border)',
                    textDecoration: 'none',
                    color: 'var(--color-primary-chocolate)',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    transition: 'border-color 0.15s, background-color 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Icon size={16} color="var(--color-warm-accent)" />
                    <span>{cat.label}</span>
                  </div>
                  <ArrowRight size={14} color="var(--color-text-muted)" />
                </Link>
              );
            })}
          </div>

          <div
            style={{
              marginTop: '1.5rem',
              paddingTop: '1.25rem',
              borderTop: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontSize: '0.8125rem',
              color: 'var(--color-text-secondary)',
            }}
          >
            <HelpCircle size={15} color="var(--color-warm-accent)" />
            <span>Need assistance locating a specific bag?</span>
            <Link to="/contact" style={{ color: 'var(--color-warm-accent)', fontWeight: 700, textDecoration: 'underline' }}>
              Contact Support
            </Link>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
