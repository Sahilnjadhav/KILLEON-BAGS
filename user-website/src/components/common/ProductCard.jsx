import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Star, Heart, ShoppingBag, Check, Eye } from 'lucide-react';
import { formatINR, calculateDiscount } from '../../utils/currency';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useApp } from '../../context/AppContext';

// Safe SVG fallback image for bag products
const FALLBACK_BAG_IMAGE =
  'data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22600%22%20height%3D%22600%22%20viewBox%3D%220%200%20600%20600%22%3E%3Crect%20fill%3D%22%23F7F3EE%22%20width%3D%22600%22%20height%3D%22600%22%2F%3E%3Cpath%20d%3D%22M200%2C240%20C200%2C180%20250%2C140%20300%2C140%20C350%2C140%20400%2C180%20400%2C240%20L440%2C240%20C450%2C240%20460%2C250%20458%2C262%20L430%2C460%20C428%2C472%20418%2C480%20405%2C480%20L195%2C480%20C182%2C480%20172%2C472%20170%2C460%20L142%2C262%20C140%2C250%20150%2C240%20160%2C240%20Z%22%20fill%3D%22none%22%20stroke%3D%22%236F4935%22%20stroke-width%3D%2212%22%20stroke-linejoin%3D%22round%22%2F%3E%3Cpath%20d%3D%22M240%2C240%20C240%2C200%20270%2C180%20300%2C180%20C330%2C180%20360%2C200%20360%2C240%22%20fill%3D%22none%22%20stroke%3D%22%23A77B5A%22%20stroke-width%3D%2210%22%2F%3E%3Ctext%20x%3D%22300%22%20y%3D%22370%22%20font-family%3D%22sans-serif%22%20font-size%3D%2224%22%20font-weight%3D%22bold%22%20fill%3D%22%233B241A%22%20text-anchor%3D%22middle%22%3EKILLEON%3C%2Ftext%3E%3C%2Fsvg%3E';

const getProductImage = (prod) => {
  if (!prod) return FALLBACK_BAG_IMAGE;
  if (Array.isArray(prod.images) && prod.images.length > 0) {
    const first = prod.images[0];
    const url = typeof first === 'string' ? first : first?.url;
    if (url) return url;
  }
  if (Array.isArray(prod.imageUrls) && prod.imageUrls.length > 0) {
    return prod.imageUrls[0];
  }
  if (Array.isArray(prod.variants) && prod.variants.length > 0) {
    const v = prod.variants[0];
    if (Array.isArray(v.images) && v.images.length > 0) {
      const vFirst = v.images[0];
      const url = typeof vFirst === 'string' ? vFirst : vFirst?.url;
      if (url) return url;
    }
    if (v.image) return typeof v.image === 'string' ? v.image : (v.image?.url || FALLBACK_BAG_IMAGE);
  }
  return FALLBACK_BAG_IMAGE;
};

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { addToast } = useApp();
  const [imgSrc, setImgSrc] = useState(getProductImage(product));
  const [isAddedBriefly, setIsAddedBriefly] = useState(false);

  useEffect(() => {
    setImgSrc(getProductImage(product));
  }, [product]);

  if (!product) return null;

  // Use the database ID when a legacy/imported product has no slug.
  const productRouteKey = product.slug || product.id || product._id;
  const productDetailsPath = productRouteKey ? `/product/${encodeURIComponent(productRouteKey)}` : '/shop';

  const inWishlist = isInWishlist(product.id || product._id);
  const discountText = calculateDiscount(product.mrp, product.price);
  const isOutOfStock = product.stockQuantity === 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 8;

  const handleImageError = () => {
    setImgSrc(FALLBACK_BAG_IMAGE);
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) {
      addToast(`"${product.name}" is currently out of stock.`, 'error');
      return;
    }
    addToCart(product, 1);
    setIsAddedBriefly(true);
    addToast(`Added "${product.name}" to your bag!`, 'success');
    setTimeout(() => {
      setIsAddedBriefly(false);
    }, 1500);
  };

  const handleToggleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isNowIn = toggleWishlist(product.id);
    if (isNowIn) {
      addToast(`Added "${product.name}" to wishlist`, 'info');
    } else {
      addToast(`Removed "${product.name}" from wishlist`, 'info');
    }
  };

  return (
    <article className="product-card" id={`product-${product.id}`}>
      <div className="product-image-container">
        <Link to={productDetailsPath} tabIndex="-1" aria-hidden="true">
          <img
            src={imgSrc}
            alt={product.name}
            className="product-image"
            loading="lazy"
            onError={handleImageError}
          />
        </Link>

        {/* Badges */}
        <div className="product-badges">
          {product.bestSeller && (
            <span className="product-badge product-badge-bestseller">Best Seller</span>
          )}
          {product.isNewArrival && (
            <span className="product-badge product-badge-new">New Arrival</span>
          )}
          {discountText && (
            <span className="product-badge product-badge-sale">{discountText}</span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          className={`product-wishlist-btn ${inWishlist ? 'in-wishlist' : ''}`}
          aria-label={inWishlist ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        >
          <Heart size={16} fill={inWishlist ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>

      <div className="product-info">
        <div className="product-category-brand">
          <span>{product.brand}</span>
          {/* Stock Status Badge */}
          {isOutOfStock ? (
            <span style={{ color: 'var(--color-error)', fontSize: '0.6875rem', fontWeight: 700 }}>
              Out of Stock
            </span>
          ) : isLowStock ? (
            <span style={{ color: 'var(--color-warning)', fontSize: '0.6875rem', fontWeight: 600 }}>
              Only {product.stockQuantity} left
            </span>
          ) : (
            <span style={{ color: 'var(--color-success)', fontSize: '0.6875rem', fontWeight: 600 }}>
              In Stock
            </span>
          )}
        </div>

        <h3 className="product-title">
          <Link to={productDetailsPath}>{product.name}</Link>
        </h3>

        {/* Rating shown only when real demo rating data exists */}
        {product.rating && (
          <div className="product-rating">
            <Star size={13} className="product-rating-star" />
            <span style={{ fontWeight: 600 }}>{product.rating}</span>
            {product.reviewCount && (
              <span style={{ color: 'var(--color-text-muted)' }}>({product.reviewCount})</span>
            )}
          </div>
        )}

        <div className="product-price-row">
          <span className="product-current-price">{formatINR(product.price)}</span>
          {product.mrp && product.mrp > product.price && (
            <span className="product-original-price">{formatINR(product.mrp)}</span>
          )}
        </div>

        {/* Both Action Buttons: View Details and Add to Cart */}
        <div className="product-card-actions">
          <Link
            to={productDetailsPath}
            className="btn btn-secondary btn-sm"
            style={{ flex: 1, padding: '0.45rem 0.6rem' }}
            aria-label={`View details of ${product.name}`}
          >
            <Eye size={14} aria-hidden="true" />
            <span>Details</span>
          </Link>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className={`btn btn-sm ${isOutOfStock ? 'btn-secondary' : 'btn-primary'}`}
            style={{ flex: 1.2, padding: '0.45rem 0.6rem' }}
            aria-label={`Add ${product.name} to shopping cart`}
          >
            {isAddedBriefly ? (
              <>
                <Check size={14} aria-hidden="true" />
                <span>Added</span>
              </>
            ) : isOutOfStock ? (
              <span>Out of Stock</span>
            ) : (
              <>
                <ShoppingBag size={14} aria-hidden="true" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
