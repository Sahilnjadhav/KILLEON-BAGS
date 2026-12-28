import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  SlidersHorizontal,
  X,
  Search,
  RotateCcw,
  Check,
  ChevronDown,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';
import { useApp } from '../context/AppContext';
import { formatINR } from '../utils/currency';

export default function ShopPage() {
  const { categories, products } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read initial category or search from URL if present
  const urlCategory = searchParams.get('category') || 'all';
  const urlSearch = searchParams.get('q') || '';

  // Local filter states
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [selectedPriceBracket, setSelectedPriceBracket] = useState('all');
  const [selectedColor, setSelectedColor] = useState('all');
  const [selectedMaterial, setSelectedMaterial] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('featured');
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Sync state if URL changes
  useEffect(() => {
    if (searchParams.get('category')) {
      setSelectedCategory(searchParams.get('category'));
    }
    if (searchParams.get('q')) {
      setSearchQuery(searchParams.get('q'));
    }
  }, [searchParams]);

  // Derive unique colors and materials from product data
  const availableColors = useMemo(() => {
    const colorSet = new Set();
    products.forEach((p) => {
      if (Array.isArray(p.availableColors)) {
        p.availableColors.forEach((c) => colorSet.add(c));
      }
    });
    return Array.from(colorSet).sort();
  }, [products]);

  const availableMaterials = useMemo(() => {
    const materialSet = new Set();
    products.forEach((p) => {
      const mat = p.material || p.specifications?.material;
      if (mat) materialSet.add(mat);
    });
    return Array.from(materialSet).sort();
  }, [products]);

  // Price brackets
  const priceBrackets = [
    { label: 'All Prices', value: 'all' },
    { label: 'Under ₹2,000', value: 'under-2000', min: 0, max: 2000 },
    { label: '₹2,000 - ₹4,000', value: '2000-4000', min: 2000, max: 4000 },
    { label: '₹4,000 - ₹7,000', value: '4000-7000', min: 4000, max: 7000 },
    { label: 'Above ₹7,000', value: 'above-7000', min: 7000, max: 999999 },
  ];

  // Reset all filters
  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setSelectedPriceBracket('all');
    setSelectedColor('all');
    setSelectedMaterial('all');
    setInStockOnly(false);
    setSortBy('featured');
    setSearchParams({});
  };

  // Check if any filter is active
  const hasActiveFilters =
    selectedCategory !== 'all' ||
    searchQuery.trim() !== '' ||
    selectedPriceBracket !== 'all' ||
    selectedColor !== 'all' ||
    selectedMaterial !== 'all' ||
    inStockOnly;

  // Filter & sort products
  const filteredProducts = useMemo(() => {
    return products
      .filter((product) => {
        // 1. Category Filter
        if (selectedCategory !== 'all') {
          const matchedCategory = categories.find((c) => c.slug === selectedCategory || c.id === selectedCategory);
          if (
            matchedCategory &&
            product.categoryId !== matchedCategory.id &&
            product.categoryId !== matchedCategory.slug &&
            product.categoryId !== matchedCategory._id
          ) {
            return false;
          }
        }

        // 2. Search Query Filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchesName = product.name?.toLowerCase().includes(q);
          const matchesBrand = product.brand?.toLowerCase().includes(q);
          const matchesDesc = product.description?.toLowerCase().includes(q);
          const matchesSku = (product.sku || product.baseSku)?.toLowerCase().includes(q);
          const matchesMaterial = (product.material || product.specifications?.material)?.toLowerCase().includes(q);
          const matchesTag = product.tags?.some((t) => t.toLowerCase().includes(q));
          if (!matchesName && !matchesBrand && !matchesDesc && !matchesSku && !matchesMaterial && !matchesTag) {
            return false;
          }
        }

        // 3. Price Bracket Filter
        if (selectedPriceBracket !== 'all') {
          const bracket = priceBrackets.find((b) => b.value === selectedPriceBracket);
          if (bracket && (product.price < bracket.min || product.price > bracket.max)) {
            return false;
          }
        }

        // 4. Color Filter
        if (selectedColor !== 'all') {
          if (!product.availableColors || !product.availableColors.includes(selectedColor)) {
            return false;
          }
        }

        // 5. Material Filter
        if (selectedMaterial !== 'all') {
          const mat = product.material || product.specifications?.material;
          if (mat !== selectedMaterial) {
            return false;
          }
        }

        // 6. Availability Filter
        if (inStockOnly && product.stockQuantity <= 0) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-low') {
          return a.price - b.price;
        }
        if (sortBy === 'price-high') {
          return b.price - a.price;
        }
        if (sortBy === 'newest') {
          return (b.isNewArrival ? 1 : 0) - (a.isNewArrival ? 1 : 0);
        }
        if (sortBy === 'popularity') {
          return (b.rating || 0) * (b.reviewCount || 0) - (a.rating || 0) * (a.reviewCount || 0);
        }
        // Default: featured first, then bestsellers
        return (b.featured ? 2 : b.bestSeller ? 1 : 0) - (a.featured ? 2 : a.bestSeller ? 1 : 0);
      });
  }, [
    products,
    categories,
    selectedCategory,
    searchQuery,
    selectedPriceBracket,
    selectedColor,
    selectedMaterial,
    inStockOnly,
    sortBy,
  ]);

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Shop All Bags' }]} />

        <div style={{ marginBottom: '2rem' }}>
          <SectionHeading
            subtitle="Executive & Lifestyle Catalogue"
            title="All Bags & Carrying Solutions"
            description="Browse precision-crafted briefcases, laptop cases, backpacks, and travel companions calibrated for modern mobility."
          />
        </div>

        {/* Top Control Bar (Search, Mobile Filter Toggle, and Sort) */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            padding: '1rem 1.25rem',
            backgroundColor: 'var(--color-white)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--color-border)',
            marginBottom: '2rem',
          }}
        >
          {/* Quick Search inside catalogue */}
          <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '420px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.85rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-text-muted)',
              }}
            />
            <input
              type="text"
              placeholder="Search by name, tag, or material..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                height: '40px',
                padding: '0 2.25rem 0 2.5rem',
                borderRadius: 'var(--radius-full)',
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-cream-surface)',
                fontSize: '0.875rem',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '0.75rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-text-muted)',
                }}
                aria-label="Clear search query"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Mobile Filter Drawer Button */}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setIsMobileFiltersOpen(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <SlidersHorizontal size={14} />
              <span>Filters {hasActiveFilters ? '• Active' : ''}</span>
            </button>

            {/* Sort Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                Sort:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  height: '38px',
                  padding: '0 1rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-white)',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: 'var(--color-primary-chocolate)',
                  cursor: 'pointer',
                }}
                aria-label="Sort products by"
              >
                <option value="featured">Featured & Recommended</option>
                <option value="newest">Newest Arrivals</option>
                <option value="popularity">Popularity & Rating</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Layout: Sidebar Filters + Main Product Grid */}
        <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
          {/* Desktop Filter Sidebar */}
          <aside
            style={{
              width: '260px',
              flexShrink: 0,
              backgroundColor: 'var(--color-white)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              padding: '1.5rem',
              display: 'none',
            }}
            className="desktop-filter-sidebar"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '1rem',
                borderBottom: '1px solid var(--color-border)',
                marginBottom: '1.25rem',
              }}
            >
              <h3 style={{ fontSize: '1rem', margin: 0, color: 'var(--color-primary-chocolate)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <SlidersHorizontal size={16} />
                <span>Filters</span>
              </h3>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--color-warm-accent)',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: 'none',
                    border: 'none',
                    padding: 0,
                  }}
                >
                  Reset All
                </button>
              )}
            </div>

            {/* 1. Category Filter */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-primary-chocolate)', marginBottom: '0.6rem' }}>
                Category
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.4rem 0.6rem',
                    borderRadius: 'var(--radius-xs)',
                    fontSize: '0.8125rem',
                    textAlign: 'left',
                    backgroundColor: selectedCategory === 'all' ? 'var(--color-cream-bg)' : 'transparent',
                    color: selectedCategory === 'all' ? 'var(--color-primary-chocolate)' : 'var(--color-text-secondary)',
                    fontWeight: selectedCategory === 'all' ? 700 : 500,
                  }}
                >
                  <span>All Categories</span>
                  <span>({products.length})</span>
                </button>
                {categories.map((cat) => {
                  const count = products.filter((p) => p.categoryId === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.slug)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.4rem 0.6rem',
                        borderRadius: 'var(--radius-xs)',
                        fontSize: '0.8125rem',
                        textAlign: 'left',
                        backgroundColor: selectedCategory === cat.slug ? 'var(--color-cream-bg)' : 'transparent',
                        color: selectedCategory === cat.slug ? 'var(--color-primary-chocolate)' : 'var(--color-text-secondary)',
                        fontWeight: selectedCategory === cat.slug ? 700 : 500,
                      }}
                    >
                      <span>{cat.name}</span>
                      <span>({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Price Bracket */}
            <div style={{ marginBottom: '1.5rem', borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-primary-chocolate)', marginBottom: '0.6rem' }}>
                Price Range
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {priceBrackets.map((bracket) => (
                  <label
                    key={bracket.value}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '0.8125rem',
                      color: 'var(--color-text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="price-bracket"
                      checked={selectedPriceBracket === bracket.value}
                      onChange={() => setSelectedPriceBracket(bracket.value)}
                    />
                    <span>{bracket.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 3. Color Filter */}
            <div style={{ marginBottom: '1.5rem', borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-primary-chocolate)', marginBottom: '0.6rem' }}>
                Colour
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                <button
                  type="button"
                  onClick={() => setSelectedColor('all')}
                  style={{
                    fontSize: '0.75rem',
                    padding: '0.25rem 0.6rem',
                    borderRadius: 'var(--radius-full)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: selectedColor === 'all' ? 'var(--color-primary-chocolate)' : 'var(--color-cream-surface)',
                    color: selectedColor === 'all' ? 'var(--color-white)' : 'var(--color-text-primary)',
                    fontWeight: 600,
                  }}
                >
                  All
                </button>
                {availableColors.slice(0, 10).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color === selectedColor ? 'all' : color)}
                    style={{
                      fontSize: '0.75rem',
                      padding: '0.25rem 0.6rem',
                      borderRadius: 'var(--radius-full)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: selectedColor === color ? 'var(--color-primary-chocolate)' : 'var(--color-cream-surface)',
                      color: selectedColor === color ? 'var(--color-white)' : 'var(--color-text-primary)',
                      fontWeight: 600,
                    }}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Availability Filter */}
            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.8125rem',
                  fontWeight: 600,
                  color: 'var(--color-primary-chocolate)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                />
                <span>In Stock Only</span>
              </label>
            </div>
          </aside>

          {/* Main Product Catalog Display */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Active Filter Chips & Result Count */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                marginBottom: '1.25rem',
              }}
            >
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                Showing <strong>{filteredProducts.length}</strong> of {products.length} bags
              </p>

              {hasActiveFilters && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                  {selectedCategory !== 'all' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        backgroundColor: 'var(--color-cream-surface)',
                        border: '1px solid var(--color-border)',
                        padding: '0.2rem 0.6rem',
                        borderRadius: 'var(--radius-full)',
                      }}
                    >
                      <span>Category: {selectedCategory}</span>
                      <button type="button" onClick={() => setSelectedCategory('all')}>
                        <X size={12} />
                      </button>
                    </span>
                  )}

                  {selectedPriceBracket !== 'all' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        backgroundColor: 'var(--color-cream-surface)',
                        border: '1px solid var(--color-border)',
                        padding: '0.2rem 0.6rem',
                        borderRadius: 'var(--radius-full)',
                      }}
                    >
                      <span>Price: {priceBrackets.find((b) => b.value === selectedPriceBracket)?.label}</span>
                      <button type="button" onClick={() => setSelectedPriceBracket('all')}>
                        <X size={12} />
                      </button>
                    </span>
                  )}

                  {selectedColor !== 'all' && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        backgroundColor: 'var(--color-cream-surface)',
                        border: '1px solid var(--color-border)',
                        padding: '0.2rem 0.6rem',
                        borderRadius: 'var(--radius-full)',
                      }}
                    >
                      <span>Color: {selectedColor}</span>
                      <button type="button" onClick={() => setSelectedColor('all')}>
                        <X size={12} />
                      </button>
                    </span>
                  )}

                  {inStockOnly && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.75rem',
                        backgroundColor: 'var(--color-cream-surface)',
                        border: '1px solid var(--color-border)',
                        padding: '0.2rem 0.6rem',
                        borderRadius: 'var(--radius-full)',
                      }}
                    >
                      <span>In Stock</span>
                      <button type="button" onClick={() => setInStockOnly(false)}>
                        <X size={12} />
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleResetFilters}
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--color-warm-accent)',
                      textDecoration: 'underline',
                      fontWeight: 600,
                      background: 'none',
                      border: 'none',
                    }}
                  >
                    Clear All
                  </button>
                </div>
              )}
            </div>

            {/* Products Grid or Empty State */}
            {filteredProducts.length === 0 ? (
              <EmptyState
                title="No Bags Match Your Filters"
                description="Try loosening your filters, adjusting the price bracket, or clearing the search query to discover other silhouettes."
                actionText="Reset All Filters"
                actionTo="#"
                onAction={handleResetFilters}
              />
            ) : (
              <div className="product-grid">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Modal / Drawer */}
      {isMobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 'var(--z-modal)',
            display: 'flex',
            alignItems: 'flex-end',
          }}
        >
          <div
            onClick={() => setIsMobileFiltersOpen(false)}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(36, 23, 16, 0.6)',
              backdropFilter: 'blur(4px)',
            }}
          />
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxHeight: '85vh',
              backgroundColor: 'var(--color-white)',
              borderTopLeftRadius: 'var(--radius-lg)',
              borderTopRightRadius: 'var(--radius-lg)',
              padding: '1.5rem',
              overflowY: 'auto',
              boxShadow: 'var(--shadow-xl)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <h3 style={{ fontSize: '1.125rem', margin: 0, color: 'var(--color-primary-chocolate)' }}>
                Filter Catalog
              </h3>
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-full)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Mobile Category Dropdown / Buttons */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                Select Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                style={{
                  width: '100%',
                  height: '42px',
                  padding: '0 0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.875rem',
                }}
              >
                <option value="all">All Categories ({products.length})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Mobile Price Range */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                Price Range
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                {priceBrackets.map((bracket) => (
                  <button
                    key={bracket.value}
                    type="button"
                    onClick={() => setSelectedPriceBracket(bracket.value)}
                    style={{
                      padding: '0.5rem',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      borderRadius: 'var(--radius-sm)',
                      border: selectedPriceBracket === bracket.value ? '2px solid var(--color-primary-chocolate)' : '1px solid var(--color-border)',
                      backgroundColor: selectedPriceBracket === bracket.value ? 'var(--color-cream-bg)' : 'var(--color-white)',
                    }}
                  >
                    {bracket.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile In Stock Toggle */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.875rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                />
                <span>In Stock Only</span>
              </label>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Button
                variant="secondary"
                size="md"
                onClick={handleResetFilters}
                style={{ flex: 1 }}
              >
                Reset
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => setIsMobileFiltersOpen(false)}
                style={{ flex: 1.5 }}
              >
                Apply ({filteredProducts.length} Results)
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
