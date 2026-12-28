import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { storageService } from '../services/storageService';

const WishlistContext = createContext(null);
const WISHLIST_STORAGE_KEY = 'wishlist_ids';

export function WishlistProvider({ children }) {
  const [wishlistIds, setWishlistIds] = useState(() => {
    return storageService.get(WISHLIST_STORAGE_KEY, []);
  });

  // Sync with storage
  useEffect(() => {
    storageService.set(WISHLIST_STORAGE_KEY, wishlistIds);
  }, [wishlistIds]);

  const toggleWishlist = useCallback((productId) => {
    if (!productId) return false;

    let added = false;
    setWishlistIds((prevIds) => {
      if (prevIds.includes(productId)) {
        added = false;
        return prevIds.filter((id) => id !== productId);
      } else {
        added = true;
        return [...prevIds, productId];
      }
    });

    return added;
  }, []);

  const isInWishlist = useCallback(
    (productId) => {
      return wishlistIds.includes(productId);
    },
    [wishlistIds]
  );

  const clearWishlist = useCallback(() => {
    setWishlistIds([]);
  }, []);

  const wishlistCount = wishlistIds.length;

  const value = {
    wishlistIds,
    toggleWishlist,
    isInWishlist,
    clearWishlist,
    wishlistCount,
  };

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
