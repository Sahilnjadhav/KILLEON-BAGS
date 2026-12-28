
import { useState, useMemo, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Star,
  Heart,
  ShoppingBag,
  Zap,
  Check,
  Layers,
  MapPin,
  Truck,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';

import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import Button from '../components/common/Button';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';

import productService from '../services/productService.js';

import { formatINR } from '../utils/currency';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useApp } from '../context/AppContext';

const FALLBACK_BAG_IMAGE =
  'data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22600%22%20height%3D%22600%22%20viewBox%3D%220%200%20600%20600%22%3E%3Crect%20fill%3D%22%23F7F3EE%22%20width%3D%22600%22%20height%3D%22600%22%2F%3E%3Cpath%20d%3D%22M200%2C240%20C200%2C180%20250%2C140%20300%2C140%20C350%2C140%20400%2C180%20400%2C240%20L440%2C240%20C450%2C240%20460%2C250%20458%2C262%20L430%2C460%20C428%2C472%20418%2C480%20405%2C480%20L195%2C480%20C182%2C480%20172%2C472%20170%2C460%20L142%2C262%20C140%2C250%20150%2C240%20160%2C240%20Z%22%20fill%3D%22none%22%20stroke%3D%22%236F4935%22%20stroke-width%3D%2212%22%20stroke-linejoin%3D%22round%22%2F%3E%3Cpath%20d%3D%22M240%2C240%20C240%2C200%20270%2C180%20300%2C180%20C330%2C180%20360%2C200%20360%2C240%22%20fill%3D%22none%22%20stroke%3D%22%23A77B5A%22%20stroke-width%3D%2210%22%2F%3E%3Ctext%20x%3D%22300%22%20y%3D%22370%22%20font-family%3D%22sans-serif%22%20font-size%3D%2224%22%20font-weight%3D%22bold%22%20fill%3D%22%233B241A%22%20text-anchor%3D%22middle%22%3EKILLEON%3C%2Ftext%3E%3C%2Fsvg%3E';

const getProductId = (product) =>
  product?.id || product?._id || null;

const getVariantId = (variant) =>
  variant?.id || variant?._id || null;

const getCategoryIdentifier = (product) =>
  product?.categoryId ||
  product?.categorySlug ||
  product?.category?.id ||
  product?.category?._id ||
  product?.category?.slug ||
  product?.category ||
  null;

const getImageUrl = (image) => {
  if (typeof image === 'string') return image;
  return image?.url || image?.secure_url || '';
};

export default function ProductDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  // -----------------------------------------------------
  // STATE
  // -----------------------------------------------------

  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [relatedProducts, setRelatedProducts] = useState([]);
  const [isRelatedLoading, setIsRelatedLoading] = useState(false);

  const [selectedVariantBySlug, setSelectedVariantBySlug] = useState({});

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);

  const [pincode, setPincode] = useState('');
  const [pincodeStatus, setPincodeStatus] = useState(null);

  // -----------------------------------------------------
  // CONTEXTS
  // -----------------------------------------------------

  const { addToCart, initiateBuyNow } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const { addToast } = useApp();

  // -----------------------------------------------------
  // FETCH PRODUCT
  // -----------------------------------------------------

  useEffect(() => {
    let isMounted = true;

    const loadProduct = async () => {
      setIsLoading(true);
      setLoadError(null);
      setProduct(null);
      setRelatedProducts([]);
      setActiveImageIndex(0);
      setQuantity(1);

      try {
        if (
          typeof productService?.fetchProductBySlug !== 'function'
        ) {
          throw new Error(
            'productService.fetchProductBySlug is not available. Check the productService.js export.'
          );
        }

        const result = await productService.fetchProductBySlug(slug);

        if (!isMounted) return;

        if (result) {
          setProduct(result);
        } else {
          setProduct(null);
          setLoadError('Product not found.');
        }
      } catch (error) {
        console.error('Product loading failed:', error);

        if (!isMounted) return;

        setProduct(null);
        setLoadError(error.message || 'Unable to load product.');
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    if (slug) {
      loadProduct();
    } else {
      setProduct(null);
      setLoadError('Product URL is invalid.');
      setIsLoading(false);
    }

    return () => {
      isMounted = false;
    };
  }, [slug]);

  // -----------------------------------------------------
  // FETCH RELATED PRODUCTS
  // -----------------------------------------------------

  useEffect(() => {
    let isMounted = true;

    const loadRelatedProducts = async () => {
      if (!product) {
        setRelatedProducts([]);
        setIsRelatedLoading(false);
        return;
      }

      const currentProductId = getProductId(product);
      const categoryId = getCategoryIdentifier(product);

      if (!currentProductId || !categoryId) {
        setRelatedProducts([]);
        setIsRelatedLoading(false);
        return;
      }

      setIsRelatedLoading(true);

      try {
        let results = [];

        // Prefer the async service method.
        if (
          typeof productService?.fetchRelatedProducts === 'function'
        ) {
          results = await productService.fetchRelatedProducts(
            currentProductId,
            categoryId,
            4
          );
        } else if (
          typeof productService?.getRelatedProducts === 'function'
        ) {
          results = productService.getRelatedProducts(
            currentProductId,
            categoryId,
            4
          );
        } else {
          console.error(
            'Related-products methods are missing from productService.',
            productService
          );
        }

        if (!isMounted) return;

        const safeResults = Array.isArray(results) ? results : [];

        // Never show the currently opened product as a related product.
        setRelatedProducts(
          safeResults.filter(
            (item) =>
              String(getProductId(item)) !== String(currentProductId)
          )
        );
      } catch (error) {
        console.error('Related products loading failed:', error);

        if (isMounted) {
          setRelatedProducts([]);
        }
      } finally {
        if (isMounted) {
          setIsRelatedLoading(false);
        }
      }
    };

    loadRelatedProducts();

    return () => {
      isMounted = false;
    };
  }, [product]);

  // -----------------------------------------------------
  // CATEGORY
  // -----------------------------------------------------

  const category = useMemo(() => {
    if (!product) return null;

    const categoryId = getCategoryIdentifier(product);

    if (
      !categoryId ||
      typeof productService?.getCategoryById !== 'function'
    ) {
      return product?.category && typeof product.category === 'object'
        ? product.category
        : null;
    }

    try {
      return (
        productService.getCategoryById(categoryId) ||
        (typeof product.category === 'object'
          ? product.category
          : null)
      );
    } catch (error) {
      console.error('Category loading failed:', error);
      return null;
    }
  }, [product]);

  // -----------------------------------------------------
  // PRODUCT VARIANTS
  // -----------------------------------------------------

  const variants = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product]
  );

  const defaultVariantId = useMemo(() => {
    if (!variants.length) return null;

    const availableVariant = variants.find(
      (variant) =>
        (variant.status || 'active') === 'active' &&
        Number(variant.stock) > 0
    );

    const activeVariant = variants.find(
      (variant) => (variant.status || 'active') === 'active'
    );

    const selected =
      availableVariant || activeVariant || variants[0];

    return getVariantId(selected);
  }, [variants]);

  const activeVariantId =
    selectedVariantBySlug[slug] || defaultVariantId;

  const selectedVariant = useMemo(() => {
    if (!variants.length) return null;

    return (
      variants.find(
        (variant) =>
          String(getVariantId(variant)) === String(activeVariantId)
      ) || variants[0]
    );
  }, [variants, activeVariantId]);

  // -----------------------------------------------------
  // SELECTED VARIANT DETAILS
  // -----------------------------------------------------

  const variantColor = selectedVariant?.colorName || 'Default';

  const variantSku =
    selectedVariant?.sku || product?.sku || '';

  const variantOriginalPrice = Number(
    selectedVariant?.originalPrice ??
      selectedVariant?.comparePrice ??
      product?.mrp ??
      product?.price ??
      0
  );

  const variantDiscountedPrice = Number(
    selectedVariant?.discountedPrice ??
      selectedVariant?.price ??
      product?.price ??
      0
  );

  const variantDiscountPercentage =
    selectedVariant?.discountPercentage !== undefined &&
    selectedVariant?.discountPercentage !== null
      ? Number(selectedVariant.discountPercentage)
      : variantOriginalPrice > variantDiscountedPrice &&
          variantOriginalPrice > 0
        ? Math.round(
            ((variantOriginalPrice - variantDiscountedPrice) /
              variantOriginalPrice) *
              100
          )
        : 0;

  const variantStock =
    typeof selectedVariant?.stock === 'number'
      ? selectedVariant.stock
      : Number(product?.stockQuantity || product?.stock || 0);

  const isVariantActive =
    (selectedVariant?.status || 'active') === 'active';

  const isOutOfStock =
    variantStock <= 0 || !isVariantActive;

  const isLowStock =
    isVariantActive && variantStock > 0 && variantStock <= 5;

  const isPurchasable =
    isVariantActive && variantStock > 0;

  const discountText =
    variantDiscountPercentage > 0
      ? `${variantDiscountPercentage}% OFF`
      : '';

  // -----------------------------------------------------
  // PRODUCT IMAGES
  // -----------------------------------------------------

  const images = useMemo(() => {
    const variantImages = Array.isArray(selectedVariant?.images)
      ? selectedVariant.images.map(getImageUrl).filter(Boolean)
      : [];

    if (variantImages.length) return variantImages;

    const singleVariantImage = getImageUrl(selectedVariant?.image);

    if (singleVariantImage) return [singleVariantImage];

    const productImages = Array.isArray(product?.images)
      ? product.images.map(getImageUrl).filter(Boolean)
      : [];

    if (productImages.length) return productImages;

    const imageUrls = Array.isArray(product?.imageUrls)
      ? product.imageUrls.map(getImageUrl).filter(Boolean)
      : [];

    if (imageUrls.length) return imageUrls;

    const singleProductImage = getImageUrl(product?.image);

    if (singleProductImage) return [singleProductImage];

    return [FALLBACK_BAG_IMAGE];
  }, [selectedVariant, product]);

  useEffect(() => {
    setActiveImageIndex(0);
    setQuantity(1);
  }, [activeVariantId]);

  // -----------------------------------------------------
  // WISHLIST
  // -----------------------------------------------------

  const inWishlist = product
    ? isInWishlist(getProductId(product))
    : false;

  // -----------------------------------------------------
  // HANDLERS
  // -----------------------------------------------------

  const handleSelectVariant = (variant) => {
    const variantId = getVariantId(variant);

    if (!variantId) return;

    setSelectedVariantBySlug((previous) => ({
      ...previous,
      [slug]: variantId,
    }));

    setActiveImageIndex(0);
    setQuantity(1);
  };

  const handleSelectImage = (index) => {
    setActiveImageIndex(index);
  };

  // -----------------------------------------------------
  // ADD TO CART
  // -----------------------------------------------------

  const handleAddToCart = () => {
    if (!isPurchasable || !selectedVariant) return;

    const result = addToCart(product, quantity, selectedVariant);

    setIsAdded(true);

    if (result?.reachedLimit) {
      addToast(
        `Updated to maximum available stock (${variantStock}) for "${product.name} (${variantColor})".`,
        'warning'
      );
    } else {
      addToast(
        `Added ${quantity} × "${product.name}" (${variantColor}) to your bag!`,
        'success'
      );
    }

    window.setTimeout(() => {
      setIsAdded(false);
    }, 2000);
  };

  // -----------------------------------------------------
  // BUY NOW
  // -----------------------------------------------------

  const handleBuyNow = () => {
    if (!isPurchasable || !selectedVariant) return;

    initiateBuyNow(product, quantity, selectedVariant);

    navigate('/checkout?buyNow=true');
  };

  // -----------------------------------------------------
  // TOGGLE WISHLIST
  // -----------------------------------------------------

  const handleToggleWishlist = () => {
    const productId = getProductId(product);

    if (!productId) return;

    const isNow = toggleWishlist(productId);

    addToast(
      isNow
        ? `Added "${product.name}" to wishlist`
        : `Removed "${product.name}" from wishlist`,
      'info'
    );
  };

  // -----------------------------------------------------
  // PINCODE CHECKER
  // -----------------------------------------------------

  const handleCheckPincode = (event) => {
    event.preventDefault();

    const cleanPin = pincode.trim().replace(/\D/g, '');

    if (cleanPin.length !== 6) {
      setPincodeStatus({
        valid: false,
        message:
          'Please enter a valid 6-digit Indian postal PIN code (e.g. 560001).',
      });
      return;
    }

    setPincodeStatus({
      valid: true,
      message: `Delivery available to ${cleanPin}: Expected in 2–4 business days via Express Air Courier. Cash on Delivery & UPI supported. (Demo Simulation)`,
    });
  };

  // -----------------------------------------------------
  // LOADING SCREEN
  // -----------------------------------------------------

  if (isLoading) {
    return (
      <PageContainer>
        <div
          className="container"
          style={{
            padding: '6rem 1.25rem',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              width: '40px',
              height: '40px',
              border: '3px solid var(--color-border)',
              borderTopColor: 'var(--color-warm-accent)',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              marginBottom: '1rem',
            }}
          />

          <p
            style={{
              color: 'var(--color-text-secondary)',
              fontSize: '0.9375rem',
            }}
          >
            Loading handcrafted product details...
          </p>
        </div>
      </PageContainer>
    );
  }

  // -----------------------------------------------------
  // PRODUCT NOT FOUND
  // -----------------------------------------------------

  if (!product) {
    return (
      <PageContainer>
        <div
          className="container"
          style={{ padding: '3rem 1.25rem' }}
        >
          <Breadcrumbs
            items={[
              { label: 'Shop', to: '/shop' },
              { label: 'Product Not Found' },
            ]}
          />

          <EmptyState
            title="Bag Not Found"
            description={
              loadError ||
              'The product you are looking for does not exist or may have been retired from the catalogue.'
            }
            actionText="Continue Shopping"
            actionTo="/shop"
          />
        </div>
      </PageContainer>
    );
  }

  // -----------------------------------------------------
  // MAIN PAGE
  // -----------------------------------------------------

  return (
    <PageContainer>
      <div
        className="container"
        style={{ padding: '2rem 1.25rem 4rem' }}
      >
        <Breadcrumbs
          items={[
            { label: 'Shop', to: '/shop' },
            ...(category
              ? [
                  {
                    label: category.name,
                    to: category.slug
                      ? `/categories/${category.slug}`
                      : '/shop',
                  },
                ]
              : []),
            { label: product.name },
          ]}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '3rem',
            marginTop: '1.5rem',
            alignItems: 'start',
          }}
        >
          {/* PRODUCT IMAGE GALLERY */}

          <div>
            <div
              style={{
                width: '100%',
                aspectRatio: '1 / 1.05',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                backgroundColor: 'var(--color-cream-surface)',
                border: '1px solid var(--color-border)',
                position: 'relative',
              }}
            >
              <img
                src={images[activeImageIndex] || FALLBACK_BAG_IMAGE}
                alt={`${product.name} - View ${activeImageIndex + 1}`}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transition: 'opacity 0.2s ease',
                }}
                onError={(event) => {
                  event.currentTarget.onerror = null;
                  event.currentTarget.src = FALLBACK_BAG_IMAGE;
                }}
              />

              <div
                style={{
                  position: 'absolute',
                  top: '1rem',
                  left: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  pointerEvents: 'none',
                }}
              >
                {product.bestSeller && (
                  <span className="product-badge product-badge-bestseller">
                    Best Seller
                  </span>
                )}

                {product.isNewArrival && (
                  <span className="product-badge product-badge-new">
                    New Arrival
                  </span>
                )}

                {discountText && (
                  <span className="product-badge product-badge-sale">
                    {discountText}
                  </span>
                )}
              </div>
            </div>

            {images.length > 1 && (
              <div
                style={{
                  display: 'flex',
                  gap: '0.75rem',
                  marginTop: '1rem',
                  overflowX: 'auto',
                  paddingBottom: '0.5rem',
                }}
              >
                {images.map((imageUrl, index) => (
                  <button
                    key={`thumb-${index}`}
                    type="button"
                    onClick={() => handleSelectImage(index)}
                    style={{
                      width: '76px',
                      height: '76px',
                      borderRadius: 'var(--radius-sm)',
                      overflow: 'hidden',
                      border:
                        activeImageIndex === index
                          ? '2.5px solid var(--color-primary-chocolate)'
                          : '1.5px solid var(--color-border)',
                      backgroundColor: 'var(--color-cream-surface)',
                      cursor: 'pointer',
                      flexShrink: 0,
                      opacity: activeImageIndex === index ? 1 : 0.65,
                      padding: 0,
                    }}
                    aria-label={`Switch to image view ${index + 1}`}
                    aria-pressed={activeImageIndex === index}
                  >
                    <img
                      src={imageUrl}
                      alt={`Thumbnail ${index + 1}`}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = FALLBACK_BAG_IMAGE;
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* PRODUCT DETAILS */}

          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '0.5rem',
              }}
            >
              <span
                style={{
                  fontSize: '0.8125rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  fontWeight: 700,
                  color: 'var(--color-warm-accent)',
                }}
              >
                {product.brand || 'KILLEON'}
              </span>

              <span
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--color-text-muted)',
                }}
              >
                SKU:{' '}
                <code
                  style={{
                    color: 'var(--color-text-primary)',
                    fontWeight: 600,
                  }}
                >
                  {variantSku || 'N/A'}
                </code>
              </span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(1.6rem, 3.5vw, 2.3rem)',
                marginBottom: '0.75rem',
                color: 'var(--color-primary-chocolate)',
                lineHeight: 1.25,
              }}
            >
              {product.name}
            </h1>

            {/* RATING AND STOCK */}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '1.25rem',
              }}
            >
              {Number(product.rating) > 0 && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    backgroundColor: 'var(--color-cream-surface)',
                    padding: '0.25rem 0.65rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <Star size={14} fill="#EAB308" color="#EAB308" />
                  <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>
                    {product.rating}
                  </span>
                </div>
              )}

              {Number(product.reviewCount) > 0 && (
                <span
                  style={{
                    fontSize: '0.875rem',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  ({product.reviewCount} verified reviews)
                </span>
              )}

              {Number(product.rating) > 0 && <span>•</span>}

              {!isVariantActive ? (
                <span
                  style={{
                    color: 'var(--color-error)',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                  }}
                >
                  Variant Inactive / Unavailable
                </span>
              ) : isOutOfStock ? (
                <span
                  style={{
                    color: 'var(--color-error)',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                  }}
                >
                  Out of Stock ({variantColor})
                </span>
              ) : isLowStock ? (
                <span
                  style={{
                    color: 'var(--color-warning)',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                  }}
                >
                  Only {variantStock} left in stock - Order soon
                </span>
              ) : (
                <span
                  style={{
                    color: 'var(--color-success)',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                  }}
                >
                  In Stock ({variantStock} units ready for {variantColor})
                </span>
              )}
            </div>

            {/* PRICE */}

            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                flexWrap: 'wrap',
                gap: '1rem',
                padding: '1rem 0',
                borderTop: '1px solid var(--color-border)',
                borderBottom: '1px solid var(--color-border)',
                marginBottom: '1.5rem',
              }}
            >
              <span
                style={{
                  fontSize: '2.1rem',
                  fontWeight: 800,
                  color: 'var(--color-primary-chocolate)',
                }}
              >
                {formatINR(variantDiscountedPrice)}
              </span>

              {variantOriginalPrice > variantDiscountedPrice && (
                <span
                  style={{
                    fontSize: '1.15rem',
                    color: 'var(--color-text-muted)',
                    textDecoration: 'line-through',
                  }}
                >
                  {formatINR(variantOriginalPrice)}
                </span>
              )}

              {discountText && (
                <span
                  style={{
                    backgroundColor: 'var(--color-badge-sale)',
                    color: 'var(--color-white)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    padding: '0.25rem 0.65rem',
                    borderRadius: 'var(--radius-xs)',
                  }}
                >
                  {discountText}
                </span>
              )}
            </div>

            {/* DESCRIPTION */}

            <p
              style={{
                fontSize: '0.95rem',
                lineHeight: 1.7,
                color: 'var(--color-text-secondary)',
                marginBottom: '1.5rem',
              }}
            >
              {product.description || 'Discover the quality and craftsmanship of KILLEON.'}
            </p>

            {/* VARIANTS */}

            {variants.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '0.5rem',
                    gap: '0.5rem',
                  }}
                >
                  <label
                    style={{
                      fontSize: '0.875rem',
                      fontWeight: 700,
                      color: 'var(--color-primary-chocolate)',
                      margin: 0,
                    }}
                  >
                    Selected Colour:{' '}
                    <span
                      style={{
                        color: 'var(--color-warm-accent)',
                        fontWeight: 600,
                      }}
                    >
                      {variantColor}
                    </span>

                    {selectedVariant?.styleName && (
                      <span
                        style={{
                          fontSize: '0.8125rem',
                          color: 'var(--color-text-secondary)',
                          fontWeight: 400,
                          marginLeft: '6px',
                        }}
                      >
                        ({selectedVariant.styleName})
                      </span>
                    )}
                  </label>

                  <span
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {variants.length} available colour{variants.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.625rem',
                  }}
                >
                  {variants.map((variant, index) => {
                    const variantId = getVariantId(variant);
                    const isSelected =
                      String(getVariantId(selectedVariant)) === String(variantId);

                    const stock = Number(variant.stock || 0);
                    const isActive = (variant.status || 'active') === 'active';
                    const isUnavailable = stock <= 0 || !isActive;

                    return (
                      <button
                        key={variantId || index}
                        type="button"
                        onClick={() => handleSelectVariant(variant)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '0.5rem 0.875rem',
                          fontSize: '0.8125rem',
                          fontWeight: isSelected ? 700 : 500,
                          borderRadius: 'var(--radius-sm)',
                          border: isSelected
                            ? '2px solid var(--color-primary-chocolate)'
                            : '1.5px solid var(--color-border)',
                          backgroundColor: isSelected
                            ? 'var(--color-cream-bg)'
                            : 'var(--color-white)',
                          color: isSelected
                            ? 'var(--color-primary-chocolate)'
                            : 'var(--color-text-primary)',
                          cursor: 'pointer',
                          opacity: isUnavailable ? 0.65 : 1,
                        }}
                        aria-pressed={isSelected}
                        title={`${variant.colorName || 'Default'} - ${formatINR(
                          variant.discountedPrice ?? variant.price ?? 0
                        )}`}
                      >
                        <span
                          className="color-swatch"
                          style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            backgroundColor: variant.colorCode || '#3D2314',
                            border: '1px solid rgba(0,0,0,0.2)',
                            flexShrink: 0,
                            display: 'inline-block',
                          }}
                        />

                        <span>{variant.colorName || 'Default'}</span>

                        {isUnavailable ? (
                          <span
                            style={{
                              fontSize: '0.6875rem',
                              fontWeight: 700,
                              color: 'var(--color-error)',
                              backgroundColor: 'var(--color-error-bg)',
                              padding: '1px 5px',
                              borderRadius: '3px',
                            }}
                          >
                            {!isActive ? 'Unavailable' : 'Sold Out'}
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: '0.75rem',
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            {formatINR(
                              variant.discountedPrice ?? variant.price ?? 0
                            )}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MATERIAL */}

            {product.material && (
              <div style={{ marginBottom: '1.5rem' }}>
                <span
                  style={{
                    fontSize: '0.8125rem',
                    color: 'var(--color-text-muted)',
                    display: 'block',
                    marginBottom: '0.25rem',
                  }}
                >
                  Crafted Material:
                </span>

                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8125rem',
                    fontWeight: 600,
                    backgroundColor: 'var(--color-cream-surface)',
                    padding: '0.35rem 0.75rem',
                    borderRadius: 'var(--radius-xs)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <Layers size={14} color="var(--color-warm-accent)" />
                  <span>{product.material}</span>
                </span>
              </div>
            )}

            {/* QUANTITY AND PURCHASE BUTTONS */}

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.85rem',
                alignItems: 'center',
                marginBottom: '1rem',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-white)',
                  height: '46px',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((current) => Math.max(1, current - 1))
                  }
                  disabled={quantity <= 1 || !isPurchasable}
                  style={{
                    padding: '0 0.85rem',
                    height: '100%',
                    fontWeight: 'bold',
                    fontSize: '1rem',
                  }}
                  aria-label="Decrease quantity"
                >
                  -
                </button>

                <span
                  style={{
                    minWidth: '36px',
                    textAlign: 'center',
                    fontWeight: 700,
                    fontSize: '0.9375rem',
                  }}
                >
                  {!isPurchasable ? 0 : quantity}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setQuantity((current) =>
                      Math.min(variantStock, current + 1)
                    )
                  }
                  disabled={quantity >= variantStock || !isPurchasable}
                  style={{
                    padding: '0 0.85rem',
                    height: '100%',
                    fontWeight: 'bold',
                    fontSize: '1rem',
                  }}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <Button
                variant="primary"
                size="lg"
                onClick={handleAddToCart}
                disabled={!isPurchasable}
                style={{ flex: '1 1 140px' }}
                icon={isAdded ? Check : ShoppingBag}
              >
                {isAdded
                  ? 'Added to Bag'
                  : !isVariantActive
                    ? 'Unavailable'
                    : isOutOfStock
                      ? 'Out of Stock'
                      : 'Add to Cart'}
              </Button>

              <Button
                variant="accent"
                size="lg"
                onClick={handleBuyNow}
                disabled={!isPurchasable}
                style={{ flex: '1 1 130px' }}
                icon={Zap}
              >
                Buy Now
              </Button>

              <button
                type="button"
                onClick={handleToggleWishlist}
                className={`action-icon-btn ${inWishlist ? 'in-wishlist' : ''}`}
                style={{
                  width: '46px',
                  height: '46px',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-white)',
                  color: inWishlist ? '#DC2626' : 'var(--color-text-primary)',
                  borderRadius: 'var(--radius-sm)',
                }}
                aria-label={
                  inWishlist ? 'Remove from wishlist' : 'Save to wishlist'
                }
              >
                <Heart
                  size={20}
                  fill={inWishlist ? 'currentColor' : 'none'}
                />
              </button>
            </div>

            {/* DELIVERY PINCODE CHECKER */}

            <div
              style={{
                backgroundColor: 'var(--color-white)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                padding: '1.25rem',
                margin: '1.75rem 0',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '0.5rem',
                }}
              >
                <MapPin size={16} color="var(--color-warm-accent)" />

                <span
                  style={{
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    color: 'var(--color-primary-chocolate)',
                  }}
                >
                  Check Delivery Availability & Timelines
                </span>
              </div>

              <form
                onSubmit={handleCheckPincode}
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  maxWidth: '340px',
                }}
              >
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="Enter 6-digit PIN code"
                  value={pincode}
                  onChange={(event) =>
                    setPincode(
                      event.target.value.replace(/\D/g, '').slice(0, 6)
                    )
                  }
                  style={{
                    flex: 1,
                    height: '38px',
                    padding: '0 0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--color-border)',
                    fontSize: '0.8125rem',
                  }}
                />

                <button
                  type="submit"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '0 1rem', height: '38px' }}
                >
                  Check
                </button>
              </form>

              {pincodeStatus && (
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: pincodeStatus.valid
                      ? 'var(--color-success)'
                      : 'var(--color-error)',
                    lineHeight: 1.5,
                    margin: '0.65rem 0 0',
                    fontWeight: 500,
                  }}
                >
                  {pincodeStatus.message}
                </p>
              )}
            </div>

            {/* PRODUCT SPECIFICATIONS */}
            {(() => {
              const specRows = [
                ['Material', product.specifications?.material],
                ['Dimensions', product.specifications?.dimensions],
                ['Weight', product.specifications?.weight],
                ['Capacity / Volume', product.specifications?.capacity],
                ['Laptop Compatibility', product.specifications?.laptopCompatibility],
                ['Compartments', product.specifications?.compartments],
                ['Pockets', product.specifications?.pockets],
                ['Closure Type', product.specifications?.closureType],
                ['Strap Type', product.specifications?.strapType],
                ['Handle Type', product.specifications?.handleType],
                ['Water Resistance', product.specifications?.waterResistance || product.specifications?.waterResistant],
                ['Suitable For', product.specifications?.suitableFor],
                ['Fit / Carrying Style', product.specifications?.carryingStyle],
                ['Additional Specifications', product.specifications?.additionalSpecifications || product.specifications?.additionalSpecs],
              ].filter(([, value]) => (typeof value === 'string' ? value.trim().length > 0 : Boolean(value)));

              if (specRows.length === 0) return null;

              return (
                <div
                  style={{
                    backgroundColor: 'var(--color-cream-surface)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1.5rem',
                    marginBottom: '1.5rem',
                  }}
                >
                  <h3
                    style={{
                      fontSize: '1rem',
                      color: 'var(--color-primary-chocolate)',
                      marginBottom: '1rem',
                    }}
                  >
                    Technical Specifications &amp; Fit
                  </h3>

                  <div style={{ overflowX: 'auto' }}>
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: '0.84rem',
                      }}
                    >
                      <tbody>
                        {specRows.map(([label, value], idx) => (
                          <tr
                            key={label}
                            style={{
                              borderBottom: idx < specRows.length - 1 ? '1px solid var(--color-border)' : 'none',
                            }}
                          >
                            <th
                              scope="row"
                              style={{
                                textAlign: 'left',
                                padding: '0.6rem 0.75rem 0.6rem 0',
                                width: '40%',
                                color: 'var(--color-text-muted)',
                                fontWeight: 600,
                                verticalAlign: 'top',
                              }}
                            >
                              {label}
                            </th>
                            <td
                              style={{
                                padding: '0.6rem 0',
                                color: 'var(--color-text-primary)',
                                fontWeight: 500,
                                wordBreak: 'break-word',
                              }}
                            >
                              {value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}

            {/* TRUST BADGES */}

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
                fontSize: '0.8125rem',
                color: 'var(--color-text-secondary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Truck size={16} color="var(--color-warm-accent)" />
                <span>
                  Complimentary express courier shipping across India on this order
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <RotateCcw size={16} color="var(--color-warm-accent)" />
                <span>
                  7-Day doorstep pickup & hassle-free return or exchange
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={16} color="var(--color-warm-accent)" />
                <span>
                  1-Year comprehensive hardware & stitching warranty included
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RELATED PRODUCTS */}

        {(isRelatedLoading || relatedProducts.length > 0) && (
          <div
            style={{
              marginTop: '5rem',
              borderTop: '1px solid var(--color-border)',
              paddingTop: '3rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '1.5rem',
                flexWrap: 'wrap',
                gap: '1rem',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    color: 'var(--color-warm-accent)',
                  }}
                >
                  You May Also Like
                </span>

                <h2
                  style={{
                    fontSize: '1.6rem',
                    color: 'var(--color-primary-chocolate)',
                    margin: '4px 0 0',
                  }}
                >
                  Related Silhouettes
                </h2>
              </div>

              <Link
                to="/shop"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  color: 'var(--color-warm-accent)',
                }}
              >
                <span>View All In Catalog</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            {isRelatedLoading && relatedProducts.length === 0 ? (
              <p
                style={{
                  color: 'var(--color-text-secondary)',
                  fontSize: '0.875rem',
                }}
              >
                Finding products you may like...
              </p>
            ) : (
              <div className="product-grid">
                {relatedProducts.map((relatedProduct, index) => (
                  <ProductCard
                    key={getProductId(relatedProduct) || index}
                    product={relatedProduct}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
