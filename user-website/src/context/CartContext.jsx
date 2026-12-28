import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { storageService } from '../services/storageService';
import { productService } from '../services/productService';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'cart_items';
const BUY_NOW_STORAGE_KEY = 'buy_now_session';

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState(() => {
    return storageService.get(CART_STORAGE_KEY, []);
  });

  const [buyNowItem, setBuyNowItemState] = useState(() => {
    return storageService.get(BUY_NOW_STORAGE_KEY, null);
  });

  // Sync cart items with storage safely
  useEffect(() => {
    storageService.set(CART_STORAGE_KEY, cartItems);
  }, [cartItems]);

  // Sync Buy Now session with storage
  useEffect(() => {
    if (buyNowItem) {
      storageService.set(BUY_NOW_STORAGE_KEY, buyNowItem);
    } else {
      storageService.remove(BUY_NOW_STORAGE_KEY);
    }
  }, [buyNowItem]);

  // Synchronize cart items with latest catalog updates from MongoDB while preserving selected quantities
  useEffect(() => {
    const syncCartFromCatalog = () => {
      const liveProducts = productService.getProducts();
      if (!Array.isArray(liveProducts) || liveProducts.length === 0) return;

      setCartItems((prevItems) => {
        if (!Array.isArray(prevItems) || prevItems.length === 0) return prevItems;
        let changed = false;

        const nextItems = prevItems.map((item) => {
          const matchedProduct = liveProducts.find(
            (p) => p.id === item.id || p._id === item.id
          );
          if (!matchedProduct) return item;

          const matchedVariant = Array.isArray(matchedProduct.variants)
            ? matchedProduct.variants.find(
                (v) =>
                  (item.variantId && v.id === item.variantId) ||
                  (item.selectedColor && v.colorName?.toLowerCase() === item.selectedColor.toLowerCase())
              ) || matchedProduct.variants[0]
            : null;

          const latestPrice = Number(
            matchedVariant?.discountedPrice ?? matchedVariant?.price ?? matchedProduct.price ?? item.price
          );
          const latestOriginal = Number(
            matchedVariant?.originalPrice ?? matchedVariant?.comparePrice ?? matchedProduct.mrp ?? latestPrice
          );
          const latestPct =
            matchedVariant?.discountPercentage ??
            (latestOriginal > latestPrice && latestOriginal > 0
              ? Math.round(((latestOriginal - latestPrice) / latestOriginal) * 100)
              : 0);
          const latestImage =
            (matchedVariant?.images && matchedVariant.images[0]) ||
            matchedVariant?.image ||
            (matchedProduct.imageUrls && matchedProduct.imageUrls[0]) ||
            item.imageUrl;
          const latestStock =
            typeof matchedVariant?.stock === 'number'
              ? matchedVariant.stock
              : typeof matchedProduct.stockQuantity === 'number'
              ? matchedProduct.stockQuantity
              : item.stockQuantity;

          const hasDiff =
            item.name !== matchedProduct.name ||
            item.slug !== matchedProduct.slug ||
            item.price !== latestPrice ||
            item.originalPrice !== latestOriginal ||
            item.imageUrl !== latestImage ||
            item.stockQuantity !== latestStock;

          if (!hasDiff) return item;
          changed = true;
          return {
            ...item,
            name: matchedProduct.name,
            slug: matchedProduct.slug,
            categoryId: matchedProduct.categoryId,
            brand: matchedProduct.brand,
            price: latestPrice,
            discountedPrice: latestPrice,
            originalPrice: latestOriginal,
            mrp: latestOriginal,
            discountPercentage: latestPct,
            imageUrl: latestImage,
            stockQuantity: latestStock,
          };
        });

        return changed ? nextItems : prevItems;
      });
    };

    syncCartFromCatalog();
    window.addEventListener('killeon_catalog_updated', syncCartFromCatalog);
    return () => window.removeEventListener('killeon_catalog_updated', syncCartFromCatalog);
  }, []);

  const addToCart = useCallback((product, quantity = 1, variantOrColor = null) => {
    if (!product || !product.id) return { success: false, message: 'Invalid product' };

    // Extract variant or color information
    let variant = null;
    let color = 'Default';

    if (variantOrColor && typeof variantOrColor === 'object') {
      variant = variantOrColor;
      color = variant.colorName || 'Default';
    } else if (typeof variantOrColor === 'string') {
      color = variantOrColor;
      if (Array.isArray(product.variants)) {
        variant = product.variants.find((v) => v.colorName?.toLowerCase() === color.toLowerCase()) || null;
      }
    } else if (Array.isArray(product.variants) && product.variants.length > 0) {
      variant = product.variants[0];
      color = variant.colorName || 'Default';
    }

    const variantId = variant?.id || null;
    const variantName = variant?.name || `${color} Edition`;
    const style = variant?.styleName || '';
    const sku = variant?.sku || product.sku || '';
    const imageUrl = (variant?.images && variant.images[0]) || variant?.image || (product.imageUrls && product.imageUrls[0]) || '';
    const price = Number(variant?.discountedPrice ?? variant?.price ?? product.price ?? 0);
    const originalPrice = Number(variant?.originalPrice ?? variant?.comparePrice ?? product.mrp ?? price);
    const discountPercentage = variant?.discountPercentage || (originalPrice > price && originalPrice > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);

    const maxStock = typeof variant?.stock === 'number'
      ? variant.stock
      : (typeof product.stockQuantity === 'number' ? product.stockQuantity : 99);

    if (maxStock <= 0) {
      return { success: false, message: `The ${color} variant is currently out of stock.` };
    }

    const cartKey = `${product.id}__${variantId || color}`;
    let reachedLimit = false;

    setCartItems((prevItems) => {
      const existingIndex = prevItems.findIndex((item) => {
        if (item.cartKey && item.cartKey === cartKey) return true;
        if (item.id === product.id) {
          if (variantId && item.variantId) return item.variantId === variantId;
          return item.selectedColor === color;
        }
        return false;
      });

      if (existingIndex > -1) {
        const currentQty = prevItems[existingIndex].quantity || 1;
        const targetQty = currentQty + quantity;
        const clampedQty = Math.min(maxStock, targetQty);

        if (clampedQty === currentQty && targetQty > maxStock) {
          reachedLimit = true;
        }

        const updated = [...prevItems];
        updated[existingIndex] = {
          ...updated[existingIndex],
          cartKey,
          variantId,
          variantName,
          color,
          selectedColor: color,
          style,
          sku,
          imageUrl,
          price,
          originalPrice,
          discountedPrice: price,
          mrp: originalPrice,
          discountPercentage,
          quantity: clampedQty,
          stockQuantity: maxStock,
        };
        return updated;
      }

      const initialQty = Math.min(maxStock, quantity > 0 ? quantity : 1);
      return [
        ...prevItems,
        {
          cartKey,
          id: product.id,
          productId: product.id,
          name: product.name,
          slug: product.slug,
          variantId,
          variantName,
          color,
          selectedColor: color,
          style,
          sku,
          imageUrl,
          price,
          originalPrice,
          discountedPrice: price,
          mrp: originalPrice,
          discountPercentage,
          categoryId: product.categoryId,
          brand: product.brand,
          quantity: initialQty,
          stockQuantity: maxStock,
        },
      ];
    });

    return {
      success: true,
      reachedLimit,
      message: reachedLimit ? `Maximum available stock (${maxStock}) reached in cart.` : 'Added to cart',
    };
  }, []);

  const removeFromCart = useCallback((cartKeyOrId, variantIdOrColor = null) => {
    setCartItems((prevItems) =>
      prevItems.filter((item) => {
        if (item.cartKey && item.cartKey === cartKeyOrId) return false;
        if (item.id === cartKeyOrId) {
          if (!variantIdOrColor) return false;
          if (item.variantId && item.variantId === variantIdOrColor) return false;
          if (item.selectedColor === variantIdOrColor) return false;
        }
        return true;
      })
    );
  }, []);

  const updateQuantity = useCallback((cartKeyOrId, quantity, variantIdOrColor = null, maxStock = 99) => {
    if (quantity <= 0) {
      removeFromCart(cartKeyOrId, variantIdOrColor);
      return;
    }

    const safeQty = Math.min(maxStock, quantity);

    setCartItems((prevItems) =>
      prevItems.map((item) => {
        const isMatch = (item.cartKey && item.cartKey === cartKeyOrId) ||
          (item.id === cartKeyOrId && (!variantIdOrColor || item.variantId === variantIdOrColor || item.selectedColor === variantIdOrColor));

        if (isMatch) {
          return {
            ...item,
            quantity: safeQty,
            stockQuantity: maxStock,
          };
        }
        return item;
      })
    );
  }, [removeFromCart]);

  const clearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  // Buy Now initiation without touching cartItems
  const initiateBuyNow = useCallback((product, quantity = 1, variantOrColor = null) => {
    if (!product || !product.id) return null;

    let variant = null;
    let color = 'Default';

    if (variantOrColor && typeof variantOrColor === 'object') {
      variant = variantOrColor;
      color = variant.colorName || 'Default';
    } else if (typeof variantOrColor === 'string') {
      color = variantOrColor;
      if (Array.isArray(product.variants)) {
        variant = product.variants.find((v) => v.colorName?.toLowerCase() === color.toLowerCase()) || null;
      }
    } else if (Array.isArray(product.variants) && product.variants.length > 0) {
      variant = product.variants[0];
      color = variant.colorName || 'Default';
    }

    const variantId = variant?.id || null;
    const variantName = variant?.name || `${color} Edition`;
    const style = variant?.styleName || '';
    const sku = variant?.sku || product.sku || '';
    const imageUrl = (variant?.images && variant.images[0]) || variant?.image || (product.imageUrls && product.imageUrls[0]) || '';
    const price = Number(variant?.discountedPrice ?? variant?.price ?? product.price ?? 0);
    const originalPrice = Number(variant?.originalPrice ?? variant?.comparePrice ?? product.mrp ?? price);
    const discountPercentage = variant?.discountPercentage || (originalPrice > price && originalPrice > 0 ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);

    const maxStock = typeof variant?.stock === 'number'
      ? variant.stock
      : (typeof product.stockQuantity === 'number' ? product.stockQuantity : 99);

    const safeQty = Math.max(1, Math.min(maxStock, quantity));

    const sessionItem = {
      cartKey: `${product.id}__${variantId || color}`,
      id: product.id,
      productId: product.id,
      name: product.name,
      slug: product.slug,
      variantId,
      variantName,
      color,
      selectedColor: color,
      style,
      sku,
      imageUrl,
      price,
      originalPrice,
      discountedPrice: price,
      mrp: originalPrice,
      discountPercentage,
      categoryId: product.categoryId,
      brand: product.brand,
      quantity: safeQty,
      stockQuantity: maxStock,
    };

    setBuyNowItemState(sessionItem);
    return sessionItem;
  }, []);

  const clearBuyNowItem = useCallback(() => {
    setBuyNowItemState(null);
  }, []);

  const cartCount = cartItems.reduce((acc, item) => acc + (item.quantity || 1), 0);
  const cartSubtotal = cartItems.reduce((acc, item) => acc + item.price * (item.quantity || 1), 0);

  const value = {
    cartItems,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    cartCount,
    cartSubtotal,
    buyNowItem,
    initiateBuyNow,
    clearBuyNowItem,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
