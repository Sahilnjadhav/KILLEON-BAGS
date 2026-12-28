import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { productService } from '../services/productService';

const AppContext = createContext(null);

export const BRAND_CONFIG = {
  name: 'KILLEON',
  descriptor: 'BAGS',
  tagline: 'Precision Engineered Bags for Modern Executives & Nomads',
  establishedYear: '2024',
  supportEmail: 'care@killeonbags.com',
  supportPhone: '+91 80000 12345',
  announcementText: 'Complimentary Pan-India Express Shipping on Orders Above ₹1,999 | Code: KILLEON10',
};

export function AppProvider({ children }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);

  const refreshCatalog = useCallback(async () => {
    try {
      const liveData = await productService.refreshFromBackend();
      if (liveData) {
        setCategories(liveData.categories || []);
        setProducts(liveData.products || []);
      }
      return liveData;
    } catch (err) {
      console.error('[AppContext] Failed to refresh catalog from backend:', err);
      return null;
    }
  }, []);

  // Initialize catalog on mount and keep synchronized with MongoDB on focus / visibility / interval
  useEffect(() => {
    let isMounted = true;
    async function loadCatalog() {
      try {
        setIsLoadingCatalog(true);
        const liveData = await productService.refreshFromBackend();
        if (isMounted && liveData) {
          setCategories(liveData.categories || []);
          setProducts(liveData.products || []);
        }
      } catch (err) {
        console.error('[AppContext] Failed to load catalog from backend:', err);
      } finally {
        if (isMounted) setIsLoadingCatalog(false);
      }
    }

    loadCatalog();

    const handleUpdate = () => {
      const live = productService.init();
      setCategories(live.categories || []);
      setProducts(live.products || []);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshCatalog();
      }
    };

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshCatalog();
      }
    }, 15000);

    window.addEventListener('killeon_catalog_updated', handleUpdate);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      window.removeEventListener('killeon_catalog_updated', handleUpdate);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [refreshCatalog]);

  const openMobileMenu = useCallback(() => setIsMobileMenuOpen(true), []);
  const closeMobileMenu = useCallback(() => setIsMobileMenuOpen(false), []);
  const toggleMobileMenu = useCallback(() => setIsMobileMenuOpen((prev) => !prev), []);

  const openMobileSearch = useCallback(() => setIsMobileSearchOpen(true), []);
  const closeMobileSearch = useCallback(() => setIsMobileSearchOpen(false), []);
  const toggleMobileSearch = useCallback(() => setIsMobileSearchOpen((prev) => !prev), []);

  const addToast = useCallback((message, type = 'info', duration = 3000) => {
    const id = Date.now() + Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const resetAllData = useCallback(async () => {
    setIsLoadingCatalog(true);
    const data = await productService.refreshFromBackend();
    setCategories(data.categories || []);
    setProducts(data.products || []);
    setIsLoadingCatalog(false);
    addToast('Catalog refreshed from backend.', 'info');
  }, [addToast]);

  const value = {
    brand: BRAND_CONFIG,
    categories,
    products,
    isLoadingCatalog,
    isMobileMenuOpen,
    openMobileMenu,
    closeMobileMenu,
    toggleMobileMenu,
    isMobileSearchOpen,
    openMobileSearch,
    closeMobileSearch,
    toggleMobileSearch,
    toasts,
    addToast,
    removeToast,
    refreshCatalog,
    resetAllData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
