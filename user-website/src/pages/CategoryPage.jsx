import React, { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';
import { productService } from '../services/productService';
import { useApp } from '../context/AppContext';

export default function CategoryPage() {
  const { slug } = useParams();
  const { categories, products: allProducts } = useApp();
  const category = categories.find((c) => c.slug === slug || c.id === slug) || productService.getCategoryBySlug(slug);
  const rawProducts = category
    ? allProducts.filter((p) => (p.categoryId === category.id || p.categoryId === category.slug) && (p.active !== false && p.status !== 'inactive'))
    : [];

  const [sortBy, setSortBy] = useState('featured');

  // Sorted products
  const products = useMemo(() => {
    return [...rawProducts].sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      if (sortBy === 'newest') return (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0);
      if (sortBy === 'popularity') return (b.rating || 0) * (b.reviewCount || 0) - (a.rating || 0) * (a.reviewCount || 0);
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [rawProducts, sortBy]);

  // Key categories to show in quick filter pills
  const priorityCategorySlugs = [
    'office-bags',
    'laptop-bags',
    'business-briefcases',
    'backpacks',
    'college-bags',
    'school-bags',
    'travel-bags',
    'duffel-bags',
    'sling-bags',
  ];

  if (!category) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '3rem 1.25rem' }}>
          <Breadcrumbs items={[{ label: 'Shop', to: '/shop' }, { label: 'Not Found' }]} />
          <EmptyState
            title="Category Not Found"
            description="The bag category you are looking for does not exist or may have been renamed."
            actionText="View All Collections"
            actionTo="/shop"
          />
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs
          items={[
            { label: 'Shop', to: '/shop' },
            { label: category.name },
          ]}
        />

        <div style={{ marginBottom: '1.5rem' }}>
          <SectionHeading
            subtitle="Curated Category"
            title={category.name}
            description={category.description}
          />
        </div>

        {/* Quick Category Switcher Pills */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginBottom: '2rem',
            paddingBottom: '1rem',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <Link
            to="/shop"
            style={{
              padding: '0.4rem 0.85rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.8125rem',
              fontWeight: 600,
              backgroundColor: 'var(--color-cream-surface)',
              border: '1px solid var(--color-border)',
              color: 'var(--color-text-secondary)',
            }}
          >
            All Collections
          </Link>

          {categories
            .filter((c) => priorityCategorySlugs.includes(c.slug))
            .map((cat) => (
              <Link
                key={cat.id}
                to={`/categories/${cat.slug}`}
                style={{
                  padding: '0.4rem 0.85rem',
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  backgroundColor: cat.slug === slug ? 'var(--color-primary-chocolate)' : 'var(--color-cream-surface)',
                  border: cat.slug === slug ? '1px solid var(--color-primary-chocolate)' : '1px solid var(--color-border)',
                  color: cat.slug === slug ? 'var(--color-white)' : 'var(--color-text-primary)',
                  transition: 'all 0.15s ease',
                }}
              >
                {cat.name}
              </Link>
            ))}
        </div>

        {/* Sort and Count Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
            Showing <strong>{products.length}</strong> {products.length === 1 ? 'silhouette' : 'silhouettes'} in {category.name}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                height: '36px',
                padding: '0 0.85rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-white)',
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'var(--color-primary-chocolate)',
                cursor: 'pointer',
              }}
              aria-label="Sort category products"
            >
              <option value="featured">Featured First</option>
              <option value="newest">Newest Arrivals</option>
              <option value="popularity">Highest Rated</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
          </div>
        </div>

        {products.length === 0 ? (
          <EmptyState
            title="No Products in This Category Yet"
            description="We are currently restocking this collection. Please check back soon or explore other designs."
            actionText="Browse Other Bags"
            actionTo="/shop"
          />
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
