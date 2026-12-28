import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  Shield,
  Truck,
  RotateCcw,
  Award,
  ChevronRight,
  Briefcase,
  Laptop,
  CheckCircle2,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import SectionHeading from '../components/common/SectionHeading';
import ProductCard from '../components/common/ProductCard';
import CategoryCard from '../components/common/CategoryCard';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useApp } from '../context/AppContext';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_HOMEPAGE_CONTENT } from '../data/cmsDefaults';

// Minimal default for homepage CMS
const HOMEPAGE_DEFAULT = {
  hero: {
    badgeText: 'EXECUTIVE & TECH CARRY GEAR 2026',
    heading: 'Engineered for Modern Executives & Nomads.',
    description: 'Discover precision-stitched briefcases, shockproof laptop backpacks, and weatherproof travel duffels calibrated for seamless boardroom-to-airport mobility.',
    primaryCtaText: 'Shop Now',
    primaryCtaLink: '/shop',
    secondaryCtaText: 'Business Briefcases',
    secondaryCtaLink: '/categories/business-briefcases',
    heroImage: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=85',
    flagshipTag: 'Flagship Briefcase',
    flagshipTitle: 'Sovereign Executive Briefcase',
    flagshipLink: '/product/sovereign-executive-leather-briefcase',
    trustStats: [
      { id: 'ts-1', value: '40+', label: 'Executive Designs' },
      { id: 'ts-2', value: '100%', label: 'Weather-Sealed' },
      { id: 'ts-3', value: '1-Year', label: 'Bag Warranty' },
    ],
  },
  ethos: {
    eyebrow: 'The KILLEON Ethos',
    text: 'Handcrafted from full-grain vegetable-tanned leathers and high-tensile ballistic nylon. Designed specifically for discerning corporate leaders, academic minds, and modern transit commuters.',
    badges: ['YKK Zippers', 'Water-Repellent', 'Ergonomic Back'],
  },
  categoriesSection: { enabled: true, subtitle: 'Curated Collections', title: 'Shop by Bag Category', description: '', actionText: 'View All Collections', actionLink: '/shop' },
  newArrivalsSection: { enabled: true, subtitle: 'Just Released', title: 'New Arrivals', description: '', actionText: 'Browse All New Arrivals', actionLink: '/shop' },
  featuredSection: { enabled: true, subtitle: "Editor's Choice", title: 'Featured Bags & Briefcases', description: '', actionText: 'Explore All Bags', actionLink: '/shop' },
  promoBanner: {
    enabled: true,
    tag: 'Executive Capsule 2026',
    title: 'The Executive Travel & Laptop Series',
    description: 'Enjoy flat 25% savings on all ballistic nylon briefcases and shockproof tech backpacks.',
    ctaText: 'Shop The Series',
    ctaLink: '/categories/laptop-bags',
    couponCode: 'EXECUTIVE25',
    image: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=700&q=80',
  },
  bestSellersSection: { enabled: true, subtitle: 'Customer Favorites', title: 'Most Loved & Best Sellers', description: '', actionText: 'View All Best Sellers', actionLink: '/shop' },
  benefitsSection: {
    enabled: true,
    subtitle: 'The KILLEON Standard',
    title: 'Why Professionals Choose Us',
    pillars: [
      { id: 'bp-1', title: 'Handcrafted Precision', description: 'High-density stitching, reinforced gussets, and premium leathers built to withstand decades of daily commute.' },
      { id: 'bp-2', title: 'Free Express Delivery', description: 'Complimentary insured courier delivery across all serviceable Indian pincodes on orders over ₹1,999.' },
      { id: 'bp-3', title: '7-Day Easy Exchange', description: 'Try your bag in the comfort of your home. Hassle-free doorstep returns and instant exchanges guaranteed.' },
      { id: 'bp-4', title: '1-Year Bag Guarantee', description: 'Every bag comes protected with our 1-year comprehensive hardware, seam, and zipper warranty.' },
    ],
  },
};

// Map benefit index to icon
const BENEFIT_ICONS = [Award, Truck, RotateCcw, Shield];

export default function HomePage() {
  const { categories, products, isLoadingCatalog, brand } = useApp();
  const { content: cms } = useCmsContent('homepage', HOMEPAGE_DEFAULT);

  // Merge CMS with defaults for safety
  const hero = cms?.hero || HOMEPAGE_DEFAULT.hero;
  const ethos = cms?.ethos || HOMEPAGE_DEFAULT.ethos;
  const categoriesSection = cms?.categoriesSection || HOMEPAGE_DEFAULT.categoriesSection;
  const newArrivalsSection = cms?.newArrivalsSection || HOMEPAGE_DEFAULT.newArrivalsSection;
  const featuredSection = cms?.featuredSection || HOMEPAGE_DEFAULT.featuredSection;
  const promoBanner = cms?.promoBanner || HOMEPAGE_DEFAULT.promoBanner;
  const bestSellersSection = cms?.bestSellersSection || HOMEPAGE_DEFAULT.bestSellersSection;
  const benefitsSection = cms?.benefitsSection || HOMEPAGE_DEFAULT.benefitsSection;

  // Filter curated lists
  const featuredProducts = products.filter((p) => p.featured && p.active).slice(0, 8);
  const bestSellerProducts = products.filter((p) => p.bestSeller && p.active).slice(0, 8);
  const newArrivalProducts = products.filter((p) => p.isNewArrival && p.active).slice(0, 8);

  // Use CMS category slugs if configured, otherwise fall back to priority list
  const cmsCategorySlugs = categoriesSection.categorySlugs;
  const priorityCategorySlugs = cmsCategorySlugs && cmsCategorySlugs.length > 0
    ? cmsCategorySlugs
    : [
        'office-bags', 'laptop-bags', 'business-briefcases', 'backpacks',
        'college-bags', 'travel-bags', 'duffel-bags', 'school-bags', 'sling-bags',
      ];

  const priorityCategories = categories.filter((c) => priorityCategorySlugs.includes(c.slug));
  const remainingCategories = categories.filter((c) => !priorityCategorySlugs.includes(c.slug));
  const displayCategories = [...priorityCategories, ...remainingCategories].slice(0, 9);

  if (isLoadingCatalog) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Loading KILLEON collection..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      {/* ===================================================================
          1. HERO SECTION (Focused on Office, Laptop & Business Bags)
          =================================================================== */}
      <section
        style={{
          backgroundColor: 'var(--color-dark-chocolate)',
          color: 'var(--color-white)',
          position: 'relative',
          overflow: 'hidden',
          padding: '4rem 0 4.5rem',
        }}
        aria-label="Welcome banner"
      >
        {/* Subtle warm accent ambient glow */}
        <div
          style={{
            position: 'absolute',
            top: '-25%',
            right: '-10%',
            width: '650px',
            height: '650px',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(167, 123, 90, 0.28) 0%, rgba(36, 23, 16, 0) 70%)',
            pointerEvents: 'none',
          }}
        />

        <div className="container" style={{ position: 'relative', zIndex: 2 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '3rem',
              alignItems: 'center',
            }}
          >
            <div style={{ maxWidth: '620px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  padding: '0.4rem 0.95rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: 'var(--color-warm-accent-light)',
                  marginBottom: '1.5rem',
                  textTransform: 'uppercase',
                }}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{hero.badgeText}</span>
              </div>

              <h1
                style={{
                  fontSize: 'clamp(2.4rem, 5vw, 3.6rem)',
                  color: 'var(--color-white)',
                  lineHeight: 1.14,
                  fontWeight: 800,
                  marginBottom: '1.25rem',
                  letterSpacing: '-0.02em',
                }}
              >
                {hero.heading}
              </h1>

              <p
                style={{
                  fontSize: 'clamp(1rem, 1.8vw, 1.15rem)',
                  color: 'var(--color-text-inverse-muted)',
                  lineHeight: 1.65,
                  marginBottom: '2rem',
                  maxWidth: '520px',
                }}
              >
                {hero.description}
              </p>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  alignItems: 'center',
                }}
              >
                <Button to={hero.primaryCtaLink || '/shop'} variant="accent" size="lg" icon={ArrowRight}>
                  {hero.primaryCtaText || 'Shop Now'}
                </Button>
                {hero.secondaryCtaText && (
                  <Button to={hero.secondaryCtaLink || '/shop'} variant="outline-white" size="lg" icon={Briefcase}>
                    {hero.secondaryCtaText}
                  </Button>
                )}
              </div>

              {/* Key Trust Stats */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '1.25rem',
                  marginTop: '2.75rem',
                  paddingTop: '2rem',
                  borderTop: '1px solid rgba(255, 255, 255, 0.12)',
                }}
              >
                {(hero.trustStats || []).map((stat) => (
                  <div key={stat.id || stat.value}>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--color-warm-accent-light)' }}>
                      {stat.value}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-inverse-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Image Showcase */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: '520px',
                  borderRadius: 'var(--radius-xl)',
                  overflow: 'hidden',
                  boxShadow: 'var(--shadow-xl)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  aspectRatio: '4 / 3.7',
                  backgroundColor: 'var(--color-primary-chocolate)',
                }}
              >
                <img
                  src={hero.heroImage || 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=85'}
                  alt="KILLEON Sovereign Executive Leather Briefcase"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                  loading="eager"
                />

                <div
                  style={{
                    position: 'absolute',
                    bottom: '1.25rem',
                    left: '1.25rem',
                    right: '1.25rem',
                    backgroundColor: 'rgba(36, 23, 16, 0.92)',
                    backdropFilter: 'blur(8px)',
                    padding: '1rem 1.25rem',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-warm-accent-light)', textTransform: 'uppercase', fontWeight: 700, margin: 0 }}>
                      {hero.flagshipTag || 'Flagship Briefcase'}
                    </p>
                    <p style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-white)', margin: 0 }}>
                      {hero.flagshipTitle || 'Sovereign Executive Briefcase'}
                    </p>
                  </div>
                  <Link
                    to={ '/shop'}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--radius-full)',
                      backgroundColor: 'var(--color-warm-accent)',
                      color: 'var(--color-white)',
                    }}
                    aria-label="View flagship product"
                  >
                    <ChevronRight size={18} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          2. BRAND INTRODUCTION & PHILOSOPHY
          =================================================================== */}
      <section
        style={{
          backgroundColor: 'var(--color-white)',
          padding: '2.5rem 0',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1.5rem',
            }}
          >
            <div style={{ maxWidth: '650px' }}>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  color: 'var(--color-warm-accent)',
                  display: 'block',
                  marginBottom: '0.35rem',
                }}
              >
                {ethos.eyebrow || `The ${brand.name} Ethos`}
              </span>
              <p
                style={{
                  fontSize: '1.05rem',
                  lineHeight: 1.6,
                  color: 'var(--color-primary-chocolate)',
                  fontWeight: 600,
                  margin: 0,
                }}
              >
                {ethos.text}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              {(ethos.badges || []).map((badge) => (
                <div key={badge} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckCircle2 size={18} color="var(--color-warm-accent)" />
                  <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{badge}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          3. FEATURED CATEGORIES SECTION
          =================================================================== */}
      {categoriesSection.enabled !== false && (
      <section className="section" id="categories-section">
        <div className="container">
          <SectionHeading
            subtitle={categoriesSection.subtitle || 'Curated Collections'}
            title={categoriesSection.title || 'Shop by Bag Category'}
            description={categoriesSection.description || ''}
            actionText={categoriesSection.actionText || 'View All Collections'}
            actionTo={categoriesSection.actionLink || '/shop'}
          />

          <div className="category-grid">
            {displayCategories.map((category) => (
              <CategoryCard key={category.id || category._id} category={category} />
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ===================================================================
          4. NEW ARRIVALS (New in Part 2)
          =================================================================== */}
      {newArrivalsSection.enabled !== false && newArrivalProducts.length > 0 && (
      <section className="section section-cream" id="new-arrivals-section">
        <div className="container">
          <SectionHeading
            subtitle={newArrivalsSection.subtitle || 'Just Released'}
            title={newArrivalsSection.title || 'New Arrivals'}
            description={newArrivalsSection.description || ''}
            actionText={newArrivalsSection.actionText || 'Browse All New Arrivals'}
            actionTo={newArrivalsSection.actionLink || '/shop'}
          />

          <div className="product-grid">
            {newArrivalProducts.map((product) => (
              <ProductCard key={product.id || product._id} product={product} />
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ===================================================================
          5. FEATURED PRODUCTS SECTION
          =================================================================== */}
      {featuredSection.enabled !== false && featuredProducts.length > 0 && (
      <section className="section" id="featured-section">
        <div className="container">
          <SectionHeading
            subtitle={featuredSection.subtitle || "Editor's Choice"}
            title={featuredSection.title || 'Featured Bags & Briefcases'}
            description={featuredSection.description || ''}
            actionText={featuredSection.actionText || 'Explore All Bags'}
            actionTo={featuredSection.actionLink || '/shop'}
          />

          <div className="product-grid">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id || product._id} product={product} />
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ===================================================================
          6. PROMOTIONAL BANNER SECTION
          =================================================================== */}
      {promoBanner.enabled !== false && (
      <section className="section" style={{ padding: '2rem 0' }}>
        <div className="container">
          <div
            style={{
              backgroundColor: 'var(--color-primary-chocolate)',
              borderRadius: 'var(--radius-xl)',
              overflow: 'hidden',
              padding: 'clamp(2rem, 5vw, 4rem)',
              color: 'var(--color-white)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '2.5rem',
              alignItems: 'center',
              position: 'relative',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div>
              {promoBanner.tag && (
                <span
                  style={{
                    display: 'inline-block',
                    backgroundColor: 'var(--color-warm-accent)',
                    color: 'var(--color-white)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.35rem 0.85rem',
                    borderRadius: 'var(--radius-xs)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '1rem',
                  }}
                >
                  {promoBanner.tag}
                </span>
              )}

              <h2
                style={{
                  fontSize: 'clamp(1.8rem, 3.5vw, 2.6rem)',
                  color: 'var(--color-white)',
                  lineHeight: 1.2,
                  marginBottom: '1rem',
                }}
              >
                {promoBanner.title}
              </h2>

              <p
                style={{
                  color: 'var(--color-text-inverse-muted)',
                  fontSize: '1rem',
                  lineHeight: 1.6,
                  marginBottom: '1.75rem',
                  maxWidth: '480px',
                }}
              >
                {promoBanner.description}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                <Button to={promoBanner.ctaLink || '/shop'} variant="accent" size="md">
                  {promoBanner.ctaText || 'Shop Now'}
                </Button>
                {promoBanner.couponCode && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '0.65rem 1rem',
                      border: '1px dashed rgba(255, 255, 255, 0.4)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.8125rem',
                      color: 'var(--color-warm-accent-light)',
                      fontWeight: 700,
                    }}
                  >
                    <span>Code:</span>
                    <span style={{ color: 'var(--color-white)', letterSpacing: '0.06em' }}>{promoBanner.couponCode}</span>
                  </div>
                )}
              </div>
            </div>

            {promoBanner.image && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <img
                  src={promoBanner.image}
                  alt="Promotional bag collection"
                  style={{
                    maxHeight: '340px',
                    borderRadius: 'var(--radius-lg)',
                    boxShadow: 'var(--shadow-md)',
                    objectFit: 'cover',
                    width: '100%',
                  }}
                  loading="lazy"
                />
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* ===================================================================
          7. BEST SELLERS SECTION
          =================================================================== */}
      {bestSellersSection.enabled !== false && bestSellerProducts.length > 0 && (
      <section className="section section-cream" id="bestsellers-section">
        <div className="container">
          <SectionHeading
            subtitle={bestSellersSection.subtitle || 'Customer Favorites'}
            title={bestSellersSection.title || 'Most Loved & Best Sellers'}
            description={bestSellersSection.description || ''}
            actionText={bestSellersSection.actionText || 'View All Best Sellers'}
            actionTo={bestSellersSection.actionLink || '/shop'}
          />

          <div className="product-grid">
            {bestSellerProducts.map((product) => (
              <ProductCard key={product.id || product._id} product={product} />
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ===================================================================
          8. BRAND BENEFITS SECTION (Trust Pillars)
          =================================================================== */}
      {benefitsSection.enabled !== false && (
      <section className="section" id="benefits-section">
        <div className="container">
          <SectionHeading
            subtitle={benefitsSection.subtitle || 'The KILLEON Standard'}
            title={benefitsSection.title || 'Why Professionals Choose Us'}
            align="center"
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '1.5rem',
              marginTop: '1.5rem',
            }}
          >
            {(benefitsSection.pillars || []).map((pillar, idx) => {
              const Icon = BENEFIT_ICONS[idx % BENEFIT_ICONS.length] || Award;
              return (
                <div
                  key={pillar.id || pillar.title}
                  style={{
                    backgroundColor: 'var(--color-white)',
                    padding: '2rem 1.5rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: 'var(--radius-full)',
                      backgroundColor: 'var(--color-cream-bg)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--color-warm-accent)',
                      marginBottom: '1rem',
                    }}
                  >
                    <Icon size={26} aria-hidden="true" />
                  </div>
                  <h3 style={{ fontSize: '1.125rem', marginBottom: '0.5rem' }}>
                    {pillar.title}
                  </h3>
                  <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      )}
    </PageContainer>
  );
}
