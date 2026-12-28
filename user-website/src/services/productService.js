import api from './api.js';
import { INITIAL_CATEGORIES } from '../data/seedData.js';

/**
 * Normalizes a product so it always contains a well-formed variants array,
 * with individual originalPrice, discountedPrice, discountPercentage, stock, images, and status.
 */
export function normalizeProductVariants(product) {
  if (!product) return null;

  // Extract clean image URLs from either string array or object array
  const extractUrls = (imgArray) => {
    if (!Array.isArray(imgArray)) return [];
    return imgArray
      .map((item) => {
        if (!item) return '';
        if (typeof item === 'string') return item;
        if (typeof item === 'object' && item.url) return item.url;
        return '';
      })
      .filter(Boolean);
  };

  const topLevelImages = extractUrls(product.images || product.imageUrls);

  // If variants exist and are non-empty
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    const normalizedVariants = product.variants.map((v, idx) => {
      const orig = Number(
        v.originalPrice ?? v.comparePrice ?? v.price ?? product.mrp ?? product.price ?? product.basePrice ?? 0
      );
      const disc = Number(v.discountedPrice ?? v.price ?? product.price ?? product.basePrice ?? 0);
      const pct = orig > disc && orig > 0 ? Math.round(((orig - disc) / orig) * 100) : 0;
      
      const vImages = extractUrls(v.images);
      const finalVariantImages = vImages.length > 0
        ? vImages
        : (v.image ? [typeof v.image === 'string' ? v.image : v.image.url] : topLevelImages);

      return {
        id: v.id || `var-${product.id || product._id}-${idx + 1}`,
        productId: v.productId || product.id || product._id,
        name: v.name || `${v.colorName || 'Default'} Edition`,
        colorName: v.colorName || 'Default',
        colorCode: v.colorCode || '#3D2314',
        styleName: v.styleName || '',
        sku: v.sku || `${product.sku || product.baseSku || 'KB-PRD'}-${idx + 1}`,
        originalPrice: orig,
        comparePrice: orig,
        discountedPrice: disc,
        price: disc,
        discountPercentage: typeof v.discountPercentage === 'number' ? v.discountPercentage : pct,
        stock: typeof v.stock === 'number' ? v.stock : (product.stockQuantity || 0),
        status: v.status || 'active',
        images: finalVariantImages,
        image: finalVariantImages[0] || (topLevelImages[0] || ''),
      };
    });

    const primaryVariant = normalizedVariants.find((v) => v.status !== 'inactive') || normalizedVariants[0];
    const syncedPrice = Number(
      product.price ?? product.basePrice ?? primaryVariant?.discountedPrice ?? primaryVariant?.price ?? 0
    );
    const syncedMrp = Number(
      product.mrp ?? product.comparePrice ?? primaryVariant?.originalPrice ?? primaryVariant?.comparePrice ?? syncedPrice
    );
    const syncedStock = normalizedVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);

    return {
      ...product,
      id: product.id || product._id,
      _id: product._id || product.id,
      price: syncedPrice,
      mrp: syncedMrp,
      basePrice: Number(product.basePrice ?? syncedPrice),
      comparePrice: Number(product.comparePrice ?? syncedMrp),
      stockQuantity: syncedStock,
      images: product.images || [],
      imageUrls: topLevelImages,
      featured: Boolean(product.featured ?? product.isFeatured),
      bestSeller: Boolean(product.bestseller ?? product.isBestseller ?? product.bestSeller),
      isNewArrival: Boolean(product.newArrival ?? product.isNew ?? product.isNewArrival),
      active: product.status ? product.status === 'active' : product.active !== false,
      variants: normalizedVariants,
    };
  }

  // Synthesize variants from availableColors if no explicit variants configured
  const colors = Array.isArray(product.availableColors) && product.availableColors.length > 0
    ? product.availableColors
    : ['Default'];

  const colorCodes = {
    Black: '#1A1A1A',
    'Black Obsidian': '#1A1A1A',
    'Charcoal Black': '#222222',
    'Dark Chocolate': '#3D2314',
    'Cognac Tan': '#9C6644',
    'Espresso Brown': '#4B2810',
    'Caramel Tan': '#9C6644',
    'Navy Blue': '#1E293B',
    'Ivory Cream': '#F4EFEA',
    'Graphite Grey': '#4A5568',
    'Olive Green': '#3E4E3A',
  };

  const origPrice = Number(product.mrp ?? product.comparePrice ?? product.price ?? product.basePrice ?? 0);
  const discPrice = Number(product.price ?? product.basePrice ?? 0);
  const discPct = origPrice > discPrice && origPrice > 0 ? Math.round(((origPrice - discPrice) / origPrice) * 100) : 0;

  const synthesizedVariants = colors.map((col, idx) => ({
    id: `var-${product.id || product._id}-${idx + 1}`,
    productId: product.id || product._id,
    name: `${col} Edition`,
    colorName: col,
    colorCode: colorCodes[col] || '#3D2314',
    styleName: 'Standard',
    sku: `${product.sku || product.baseSku || 'KB-PRD'}-${idx + 1}`,
    originalPrice: origPrice,
    comparePrice: origPrice,
    discountedPrice: discPrice,
    price: discPrice,
    discountPercentage: discPct,
    stock: product.stockQuantity || 10,
    status: 'active',
    images: topLevelImages,
    image: topLevelImages[0] || '',
  }));

  return {
    ...product,
    id: product.id || product._id,
    _id: product._id || product.id,
    price: discPrice,
    mrp: origPrice,
    basePrice: discPrice,
    comparePrice: origPrice,
    images: product.images || [],
    imageUrls: topLevelImages,
    featured: Boolean(product.featured ?? product.isFeatured),
    bestSeller: Boolean(product.bestseller ?? product.isBestseller ?? product.bestSeller),
    isNewArrival: Boolean(product.newArrival ?? product.isNew ?? product.isNewArrival),
    active: product.status ? product.status === 'active' : product.active !== false,
    variants: synthesizedVariants,
  };
}

// In-memory catalog state (populated only from real backend)
let catalogCache = {
  categories: INITIAL_CATEGORIES,
  products: [],
  isLoaded: false,
};

export const productService = {
  /**
   * Synchronous accessor for currently cached products (empty until backend responds)
   */
  getProducts() {
    return catalogCache.products;
  },

  /**
   * Synchronous accessor for categories
   */
  getCategories() {
    return catalogCache.categories;
  },

  getCategoryBySlug(slug) {
    if (!slug) return null;
    return catalogCache.categories.find(
      (c) => c.slug === slug || c.id === slug
    ) || null;
  },

  getCategoryById(id) {
    if (!id) return null;
    return catalogCache.categories.find(
      (c) => c.id === id || c.slug === id || c._id === id
    ) || null;
  },

  getProductsByCategory(categoryId) {
    if (!categoryId) return [];
    return catalogCache.products.filter(
      (p) => p.categoryId === categoryId || p.categorySlug === categoryId
    );
  },

  /**
   * Synchronous finder from local cache
   */
  getProductBySlug(slug) {
    if (!slug) return null;
    return catalogCache.products.find(
      (p) => p.slug === slug || p.id === slug || p._id === slug
    ) || null;
  },

  /**
   * Asynchronous fetch from real backend MongoDB API
   */
  async fetchProductBySlug(slug) {
    if (!slug) return null;

    // Product links normally use slugs. Older/imported catalogue records may
    // only have an ID, so also support /product/:id URLs.
    try {
      const res = await api.products.getBySlug(decodeURIComponent(slug));
      const prod = res.data?.product || res.product || res.data || res;
      if (prod && (prod.id || prod._id || prod.slug)) {
        const normalized = normalizeProductVariants(prod);
        const idx = catalogCache.products.findIndex(
          (p) => p.id === normalized.id || p._id === normalized._id || p.slug === normalized.slug
        );
        if (idx > -1) {
          catalogCache.products[idx] = normalized;
          if (typeof window !== 'undefined') window.dispatchEvent(new Event('killeon_catalog_updated'));
        }
        return normalized;
      }
    } catch (slugError) {
      // Continue to the ID lookup below; the route param may be a product ID.
    }

    try {
      const res = await api.products.getById(decodeURIComponent(slug));
      const prod = res.data?.product || res.product || res.data || res;
      if (prod && (prod.id || prod._id || prod.slug)) {
        return normalizeProductVariants(prod);
      }
    } catch (idError) {
      // Use the already-loaded catalogue as the final fallback.
    }

    return catalogCache.products.find(
      (p) => p.slug === slug || p.id === slug || p._id === slug
    ) || null;
  },

  async fetchProductById(id) {
    try {
      const res = await api.products.getById(id);
      const prod = res.data?.product || res.product || res.data || res;
      return normalizeProductVariants(prod);
    } catch {
      return catalogCache.products.find((p) => p.id === id || p._id === id) || null;
    }
  },

  /**
   * Synchronous related products lookup from in-memory cache
   */
  getRelatedProducts(currentProductId, categoryId, limit = 4) {
    return catalogCache.products
      .filter((p) => {
        const pid = p.id || p._id;
        if (String(pid) === String(currentProductId)) return false;
        if (!categoryId) return true;
        return p.categoryId === categoryId || p.categorySlug === categoryId;
      })
      .slice(0, limit);
  },

  /**
   * Live related products fetch from MongoDB API
   */
  async fetchRelatedProducts(currentProductId, categoryId, limit = 4) {
    try {
      const params = { status: 'active', limit: limit + 4, _t: Date.now() };
      if (categoryId) params.category = categoryId;
      const res = await api.products.getAll(params);
      const list = (res.data?.products || res.products || []).map(normalizeProductVariants);
      return list
        .filter((p) => String(p.id || p._id) !== String(currentProductId))
        .slice(0, limit);
    } catch {
      return this.getRelatedProducts(currentProductId, categoryId, limit);
    }
  },

  /**
   * Live backend query for shop filters
   */
  async getProductsAsync(params = {}) {
    const res = await api.products.getAll({ status: 'active', _t: Date.now(), ...params });
    const list = res.data?.products || res.products || [];
    return list.map(normalizeProductVariants);
  },

  /**
   * Live backend refresh
   */
  async refreshFromBackend() {
    try {
      const [prodsRes, catsRes] = await Promise.all([
        api.products.getAll({ limit: 200, _t: Date.now() }),
        api.categories.getAll().catch(() => null),
      ]);

      const rawProds = prodsRes.data?.products || prodsRes.products || [];
      const normalizedProds = rawProds.map(normalizeProductVariants);

      catalogCache.products = normalizedProds;
      catalogCache.isLoaded = true;

      const rawCats = catsRes?.data?.categories || catsRes?.categories;
      if (Array.isArray(rawCats) && rawCats.length > 0) {
        catalogCache.categories = rawCats;
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('killeon_catalog_updated'));
      }

      return {
        products: catalogCache.products,
        categories: catalogCache.categories,
      };
    } catch (err) {
      console.warn('[productService] Backend fetch error:', err.message);
      return {
        products: catalogCache.products,
        categories: catalogCache.categories,
      };
    }
  },

  init() {
    return {
      products: catalogCache.products,
      categories: catalogCache.categories,
    };
  },
};

export default productService;
