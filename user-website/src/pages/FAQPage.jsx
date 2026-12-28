import React, { useState, useMemo } from 'react';
import {
  ChevronDown,
  HelpCircle,
  Briefcase,
  Truck,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useCmsContent } from '../hooks/useCmsContent';
import { INITIAL_FAQS } from '../data/cmsDefaults';

// Fallback icon map for FAQ categories
const CATEGORY_ICONS = {
  default: HelpCircle,
  'Executive Briefcases & Laptop Bags': Briefcase,
  'Ergonomic Backpacks & Travel Bags': Sparkles,
  'Shipping, Delivery & Tracking': Truck,
  'Returns, Exchanges & Warranty Draft': RotateCcw,
  'Product Care & Warranty': ShieldCheck,
};

function getIcon(category) {
  return CATEGORY_ICONS[category] || CATEGORY_ICONS.default;
}

export default function FAQPage() {
  const { content: faqsData, loading } = useCmsContent('faqs', INITIAL_FAQS);
  const [openId, setOpenId] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');

  // Normalize — backend returns array directly when stored under 'faqs' key
  const faqs = useMemo(() => {
    if (!Array.isArray(faqsData)) return [];
    return faqsData
      .filter((f) => f.status === 'active')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [faqsData]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(faqs.map((f) => f.category).filter(Boolean)));
    return cats;
  }, [faqs]);

  const filteredFaqs = useMemo(() => {
    if (activeCategory === 'all') return faqs;
    return faqs.filter((f) => f.category === activeCategory);
  }, [faqs, activeCategory]);

  // Group by category for display
  const grouped = useMemo(() => {
    const map = {};
    filteredFaqs.forEach((faq) => {
      const cat = faq.category || 'General';
      if (!map[cat]) map[cat] = [];
      map[cat].push(faq);
    });
    return map;
  }, [filteredFaqs]);

  if (loading) {
    return (
      <PageContainer>
        <LoadingSpinner fullPage message="Loading FAQs..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '860px' }}>
        <Breadcrumbs items={[{ label: 'FAQs' }]} />

        <SectionHeading
          subtitle="Help Center"
          title="Frequently Asked Questions"
          description="Everything you need to know about our bags, delivery, returns, and care."
          align="center"
        />

        {/* Category Filter Tabs */}
        {categories.length > 1 && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              justifyContent: 'center',
              margin: '1.5rem 0',
            }}
          >
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              style={{
                padding: '7px 16px',
                borderRadius: '20px',
                border: '1px solid var(--color-border)',
                fontSize: '0.8125rem',
                fontWeight: activeCategory === 'all' ? 700 : 500,
                backgroundColor: activeCategory === 'all' ? 'var(--color-primary-chocolate)' : 'var(--color-white)',
                color: activeCategory === 'all' ? 'var(--color-white)' : 'var(--color-text-secondary)',
                cursor: 'pointer',
              }}
            >
              All Topics
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                style={{
                  padding: '7px 16px',
                  borderRadius: '20px',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.8125rem',
                  fontWeight: activeCategory === cat ? 700 : 500,
                  backgroundColor: activeCategory === cat ? 'var(--color-primary-chocolate)' : 'var(--color-white)',
                  color: activeCategory === cat ? 'var(--color-white)' : 'var(--color-text-secondary)',
                  cursor: 'pointer',
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {faqs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem 2rem', color: 'var(--color-text-muted)' }}>
            <HelpCircle size={40} style={{ marginBottom: '1rem', opacity: 0.4 }} />
            <p>No FAQs available yet. Check back soon.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', marginTop: '1.5rem' }}>
            {Object.entries(grouped).map(([category, items]) => {
              const Icon = getIcon(category);
              return (
                <div key={category}>
                  {/* Category heading */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '1rem' }}>
                    <Icon size={20} color="var(--color-warm-accent)" />
                    <h3 style={{ fontSize: '1.0625rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>
                      {category}
                    </h3>
                  </div>

                  {/* Accordion items */}
                  <div
                    style={{
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-lg)',
                      overflow: 'hidden',
                    }}
                  >
                    {items.map((faq, idx) => {
                      const isOpen = openId === faq.id;
                      return (
                        <div
                          key={faq.id}
                          style={{
                            borderBottom: idx < items.length - 1 ? '1px solid var(--color-border)' : 'none',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setOpenId(isOpen ? null : faq.id)}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              width: '100%',
                              padding: '1.1rem 1.25rem',
                              backgroundColor: isOpen ? 'var(--color-cream-surface)' : 'var(--color-white)',
                              border: 'none',
                              cursor: 'pointer',
                              textAlign: 'left',
                              gap: '1rem',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.9375rem',
                                fontWeight: 600,
                                color: isOpen ? 'var(--color-primary-chocolate)' : 'var(--color-text-primary)',
                                lineHeight: 1.4,
                              }}
                            >
                              {faq.question}
                            </span>
                            <ChevronDown
                              size={18}
                              color="var(--color-warm-accent)"
                              style={{
                                flexShrink: 0,
                                transform: isOpen ? 'rotate(180deg)' : 'rotate(0)',
                                transition: 'transform 0.2s ease',
                              }}
                            />
                          </button>
                          {isOpen && (
                            <div
                              style={{
                                padding: '0 1.25rem 1.1rem',
                                fontSize: '0.9rem',
                                lineHeight: 1.75,
                                color: 'var(--color-text-secondary)',
                                backgroundColor: 'var(--color-cream-surface)',
                              }}
                            >
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* CTA section */}
        <div
          style={{
            marginTop: '3.5rem',
            padding: '2rem',
            backgroundColor: 'var(--color-dark-chocolate)',
            borderRadius: 'var(--radius-xl)',
            textAlign: 'center',
            color: 'var(--color-white)',
          }}
        >
          <HelpCircle size={28} color="var(--color-warm-accent)" style={{ marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>Still have questions?</h3>
          <p style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.75)', marginBottom: '1.25rem' }}>
            Our team is happy to help you choose the right bag.
          </p>
          <Button to="/contact" variant="outline-light" size="md">
            Contact Us
          </Button>
        </div>
      </div>
    </PageContainer>
  );
}
