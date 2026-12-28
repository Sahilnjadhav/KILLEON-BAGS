import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';
import { useApp } from '../context/AppContext';

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [searchInput, setSearchInput] = useState(query);
  const navigate = useNavigate();
  const { products } = useApp();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchInput.trim())}`);
    } else {
      navigate('/search');
    }
  };

  const cleanQuery = query.trim().toLowerCase();
  const searchResults = cleanQuery
    ? products.filter((p) => {
        const mat = p.material || p.specifications?.material || '';
        const sku = p.sku || p.baseSku || '';
        return (
          (p.name || '').toLowerCase().includes(cleanQuery) ||
          (p.brand || '').toLowerCase().includes(cleanQuery) ||
          (p.description || '').toLowerCase().includes(cleanQuery) ||
          mat.toLowerCase().includes(cleanQuery) ||
          sku.toLowerCase().includes(cleanQuery) ||
          (p.tags && p.tags.some((t) => (t || '').toLowerCase().includes(cleanQuery)))
        );
      })
    : [];

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs
          items={[
            { label: 'Shop', to: '/shop' },
            { label: query ? `Search: "${query}"` : 'Search Catalog' },
          ]}
        />

        <SectionHeading
          subtitle="Search Catalog"
          title={query ? `Search Results for "${query}"` : 'Search KILLEON Catalog'}
          description={
            query
              ? `Found ${searchResults.length} matching bag ${searchResults.length === 1 ? 'model' : 'models'}.`
              : 'Search through over 40+ handcrafted bags, school packs, briefcases, and travel essentials.'
          }
        />

        {/* Search Input Bar */}
        <div style={{ maxWidth: '600px', marginBottom: '2.5rem' }}>
          <form onSubmit={handleSearchSubmit}>
            <div className="search-input-wrapper">
              <Search size={18} className="search-icon-left" />
              <input
                type="search"
                className="search-input"
                style={{ height: '48px', fontSize: '1rem', paddingLeft: '2.75rem' }}
                placeholder="Search backpacks, leather, trolleys, gym bags..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                autoFocus={!query}
              />
              <button
                type="submit"
                className="search-submit-btn"
                style={{ width: '38px', height: '38px' }}
                aria-label="Submit search"
              >
                <ArrowRight size={16} />
              </button>
            </div>
          </form>

          {/* Quick search tags */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.85rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Popular:</span>
            {['Backpack', 'Laptop', 'Leather', 'Travel', 'Waterproof', 'Briefcase'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setSearchInput(tag);
                  navigate(`/search?q=${encodeURIComponent(tag)}`);
                }}
                style={{
                  fontSize: '0.75rem',
                  padding: '0.2rem 0.6rem',
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--color-cream-surface)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {query && searchResults.length === 0 ? (
          <EmptyState
            title={`No results found for "${query}"`}
            description="Try checking for typos, using broader keywords, or exploring our categories."
            actionText="Browse All Products"
            actionTo="/shop"
          />
        ) : (
          <div className="product-grid">
            {searchResults.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
