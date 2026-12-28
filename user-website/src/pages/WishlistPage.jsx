import React from 'react';
import { Heart, Trash2 } from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import SectionHeading from '../components/common/SectionHeading';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';
import Button from '../components/common/Button';
import { useWishlist } from '../context/WishlistContext';
import { useApp } from '../context/AppContext';

export default function WishlistPage() {
  const { wishlistIds, clearWishlist } = useWishlist();
  const { products } = useApp();

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Wishlist' }]} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
          <SectionHeading
            subtitle="Saved Items"
            title={`Your Wishlist (${wishlistProducts.length})`}
            description="Items you have bookmarked for your next journey."
            className="mb-0"
          />

          {wishlistProducts.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={clearWishlist}
              icon={Trash2}
            >
              Clear All Wishlist
            </Button>
          )}
        </div>

        {wishlistProducts.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="Your Wishlist is Empty"
            description="You haven't saved any bags to your wishlist yet. Tap the heart icon on any product to save it for later."
            actionText="Discover Our Bags"
            actionTo="/shop"
          />
        ) : (
          <div className="product-grid">
            {wishlistProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
