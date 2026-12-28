import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import adminApi, { getAdminToken } from '../services/api';
import {
  INITIAL_CATEGORIES,
  INITIAL_SUBCATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_STORES,
  INITIAL_OFFERS,
  INITIAL_QR_CARDS,
  INITIAL_HOMEPAGE_CONTENT,
  INITIAL_ABOUT_CONTENT,
  INITIAL_CONTACT_CONTENT,
  INITIAL_PRIVACY_CONTENT,
  INITIAL_TERMS_CONTENT,
  INITIAL_SHIPPING_CONTENT,
  INITIAL_RETURN_CONTENT,
  INITIAL_FAQS,
  INITIAL_FOOTER_CONTENT,
  INITIAL_SETTINGS,
} from '../data/initialData';

const DataContext = createContext(null);
const STORAGE_KEY = 'killeon_admin_data_part2_v2';

function normalizeAdminOrder(order) {
  if (!order) return null;
  const id = order.orderNumber || order.id || order._id;
  const orderNumber = order.orderNumber || id;
  const date = order.date || order.createdAt || new Date().toISOString();
  const rawStatus = (order.orderStatus || order.status || 'pending').toLowerCase();

  return {
    ...order,
    id,
    orderNumber,
    date,
    orderStatus: rawStatus,
    status: rawStatus,
    customerName: order.customerName || 'Customer',
    customerEmail: order.customerEmail || '',
    customerPhone: order.customerPhone || '',
    paymentMethod: order.paymentMethod || 'Cash on Delivery (COD)',
    paymentStatus: (order.paymentStatus || 'pending').toLowerCase(),
    total: Number(order.total ?? order.pricing?.total ?? 0),
    subtotal: Number(order.subtotal ?? order.pricing?.subtotal ?? 0),
    discount: Number(order.discount ?? order.pricing?.discount ?? 0),
    shippingFee: Number(order.shippingFee ?? order.pricing?.shipping ?? 0),
    trackingNumber: order.trackingNumber || '',
    shippingNotes: order.shippingNotes || '',
    items: (order.items || []).map((item) => ({
      ...item,
      id: item.productId || item.id || 'item',
      productId: item.productId || item.id,
      productName: item.productName || item.name || 'Product',
      name: item.name || item.productName || 'Product',
      colorName: item.colorName || item.selectedColor || item.color || 'Default',
      selectedColor: item.selectedColor || item.colorName || item.color || 'Default',
      styleName: item.styleName || item.style || '',
      sku: item.sku || '',
      quantity: Number(item.quantity || 1),
      price: Number(item.price ?? item.purchasePrice ?? 0),
      purchasePrice: Number(item.purchasePrice ?? item.price ?? 0),
      image: item.image || item.imageUrl || '',
      imageUrl: item.imageUrl || item.image || '',
    })),
    shippingAddress: order.shippingAddress || {},
    timeline: Array.isArray(order.timeline) ? order.timeline : [],
    returnRequest: order.returnRequest?.requested ? order.returnRequest : null,
  };
}

export function DataProvider({ children }) {
  // Primary state: Orders initially start EMPTY (0) as per requirements
  const [data, setData] = useState({
    categories: INITIAL_CATEGORIES,
    subcategories: INITIAL_SUBCATEGORIES,
    products: INITIAL_PRODUCTS,
    orders: [], // Real orders from MongoDB - 0 initially if no orders placed
    customers: [],
    inventoryLogs: [],
    stores: INITIAL_STORES,
    offers: INITIAL_OFFERS,
    qrCards: INITIAL_QR_CARDS,
    homepageContent: INITIAL_HOMEPAGE_CONTENT,
    aboutContent: INITIAL_ABOUT_CONTENT,
    contactContent: INITIAL_CONTACT_CONTENT,
    privacyContent: INITIAL_PRIVACY_CONTENT,
    termsContent: INITIAL_TERMS_CONTENT,
    shippingContent: INITIAL_SHIPPING_CONTENT,
    returnContent: INITIAL_RETURN_CONTENT,
    faqs: INITIAL_FAQS,
    footerContent: INITIAL_FOOTER_CONTENT,
    settings: INITIAL_SETTINGS,
  });

  const [loading, setLoading] = useState(true);
  const [dashboardMetrics, setDashboardMetrics] = useState(null);
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [lowStockSummary, setLowStockSummary] = useState({
    outOfStockCount: 0,
    criticalStockCount: 0,
    lowStockCount: 0,
  });
  const [lowStockLoading, setLowStockLoading] = useState(false);
  const [lowStockLastUpdated, setLowStockLastUpdated] = useState(null);
  const syncTimeoutRef = useRef(null);

  // ──────────────────────────────────────────────────────────────────────────
  // Live Backend Synchronization
  // ──────────────────────────────────────────────────────────────────────────
  const refreshLowStockAlerts = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setLowStockAlerts([]);
      return [];
    }

    setLowStockLoading(true);
    try {
      const res = await adminApi.inventory.getLowStock(3);
      if (res && Array.isArray(res.alerts)) {
        setLowStockAlerts(res.alerts);
        setLowStockSummary(
          res.summary || {
            outOfStockCount: res.alerts.filter((a) => a.stock === 0).length,
            criticalStockCount: res.alerts.filter((a) => a.stock === 1).length,
            lowStockCount: res.alerts.filter((a) => a.stock >= 2 && a.stock < 3).length,
          }
        );
        setLowStockLastUpdated(new Date().toISOString());
        return res.alerts;
      }
    } catch (err) {
      console.warn('[DataContext] Failed to refresh low-stock alerts:', err.message);
    } finally {
      setLowStockLoading(false);
    }
    return [];
  }, []);

  const refreshOrders = useCallback(async () => {
    const token = getAdminToken();
    if (!token) return;

    try {
      const [ordersRes, metricsRes] = await Promise.all([
        adminApi.orders.getAll({ limit: 100 }),
        adminApi.dashboard.getMetrics().catch(() => null),
        refreshLowStockAlerts(),
      ]);

      if (ordersRes && Array.isArray(ordersRes.orders)) {
        const normalized = ordersRes.orders.map(normalizeAdminOrder);
        setData((prev) => ({
          ...prev,
          orders: normalized,
        }));
      }

      if (metricsRes && metricsRes.metrics) {
        setDashboardMetrics(metricsRes.metrics);
      }
    } catch (err) {
      console.warn('[DataContext] Failed to refresh orders from backend:', err.message);
    }
  }, [refreshLowStockAlerts]);

  const refreshAllFromBackend = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const [
        ordersRes,
        productsRes,
        categoriesRes,
        subcategoriesRes,
        customersRes,
        metricsRes,
        contentRes,
      ] = await Promise.all([
        adminApi.orders.getAll({ limit: 100 }).catch(() => ({ orders: [] })),
        adminApi.products.getAll({ all: 'true' }).catch(() => null),
        adminApi.categories.getAll().catch(() => null),
        adminApi.subcategories.getAll().catch(() => null),
        adminApi.customers.getAll().catch(() => null),
        adminApi.dashboard.getMetrics().catch(() => null),
        adminApi.content.getAll().catch(() => null),
        refreshLowStockAlerts(),
      ]);

      // Build CMS updates from MongoDB if available
      const cmsUpdates = {};
      if (contentRes && contentRes.contents && Array.isArray(contentRes.contents)) {
        const cmsMap = {};
        contentRes.contents.forEach((c) => { cmsMap[c.key] = c.data; });
        if (cmsMap.homepage) cmsUpdates.homepageContent = cmsMap.homepage;
        if (cmsMap.about) cmsUpdates.aboutContent = cmsMap.about;
        if (cmsMap.contact) cmsUpdates.contactContent = cmsMap.contact;
        if (cmsMap.privacy) cmsUpdates.privacyContent = cmsMap.privacy;
        if (cmsMap.terms) cmsUpdates.termsContent = cmsMap.terms;
        if (cmsMap.shipping) cmsUpdates.shippingContent = cmsMap.shipping;
        if (cmsMap.return) cmsUpdates.returnContent = cmsMap.return;
        if (cmsMap.faqs && Array.isArray(cmsMap.faqs)) cmsUpdates.faqs = cmsMap.faqs;
        if (cmsMap.footer) cmsUpdates.footerContent = cmsMap.footer;
      }

      setData((prev) => ({
        ...prev,
        orders: ordersRes && Array.isArray(ordersRes.orders) ? ordersRes.orders.map(normalizeAdminOrder) : [],
        products: productsRes && Array.isArray(productsRes.products) ? productsRes.products : prev.products,
        categories: categoriesRes && Array.isArray(categoriesRes.categories) ? categoriesRes.categories : prev.categories,
        subcategories: subcategoriesRes && Array.isArray(subcategoriesRes.subcategories) ? subcategoriesRes.subcategories : prev.subcategories,
        customers: customersRes && Array.isArray(customersRes.customers) ? customersRes.customers : prev.customers,
        ...cmsUpdates,
      }));

      if (metricsRes && metricsRes.metrics) {
        setDashboardMetrics(metricsRes.metrics);
      }
    } catch (err) {
      console.warn('[DataContext] Error initializing from backend:', err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load on mount
  useEffect(() => {
    refreshAllFromBackend();
  }, [refreshAllFromBackend]);

  // Polling every 8 seconds when window is active + immediate refresh when returning to the tab
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && getAdminToken()) {
        refreshOrders();
      }
    }, 8000);

    const handleFocus = () => {
      if (getAdminToken()) refreshOrders();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && getAdminToken()) {
        refreshOrders();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshOrders]);

  // ──────────────────────────────────────────────────────────────────────────
  // Order Operations (Direct Backend Integration)
  // ──────────────────────────────────────────────────────────────────────────
  const updateOrderStatus = useCallback(
    async (orderId, newStatus) => {
      const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'placed', 'confirmed'];
      if (!validStatuses.includes(newStatus.toLowerCase())) {
        return { success: false, error: 'Invalid order status.' };
      }

      try {
        const res = await adminApi.orders.updateStatus(orderId, {
          orderStatus: newStatus,
          status: newStatus,
        });

        if (res && res.order) {
          const normalized = normalizeAdminOrder(res.order);
          setData((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === orderId ? normalized : o)),
          }));
          return { success: true, order: normalized };
        }
      } catch (err) {
        console.error('[DataContext] updateOrderStatus failed on backend:', err);
        return { success: false, error: err.message || 'Failed to update order status on backend.' };
      }

      // Optimistic local fallback
      setData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                orderStatus: newStatus.toLowerCase(),
                status: newStatus.toLowerCase(),
                paymentStatus:
                  newStatus === 'delivered' ? 'paid' : newStatus === 'cancelled' ? (o.paymentStatus === 'paid' ? 'refunded' : 'cancelled') : o.paymentStatus,
              }
            : o
        ),
      }));
      return { success: true };
    },
    []
  );

  const updateOrderShipping = useCallback(
    async (orderId, { trackingNumber, shippingNotes }) => {
      try {
        const res = await adminApi.orders.updateStatus(orderId, {
          trackingNumber: trackingNumber !== undefined ? trackingNumber.trim() : undefined,
          shippingNotes: shippingNotes !== undefined ? shippingNotes.trim() : undefined,
        });

        if (res && res.order) {
          const normalized = normalizeAdminOrder(res.order);
          setData((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === orderId ? normalized : o)),
          }));
          return { success: true, order: normalized };
        }
      } catch (err) {
        console.error('[DataContext] updateOrderShipping failed on backend:', err);
        return { success: false, error: err.message || 'Failed to update shipping on backend.' };
      }

      setData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                trackingNumber: trackingNumber !== undefined ? trackingNumber : o.trackingNumber,
                shippingNotes: shippingNotes !== undefined ? shippingNotes : o.shippingNotes,
              }
            : o
        ),
      }));
      return { success: true };
    },
    []
  );

  const handleReturnRequest = useCallback(
    async (orderId, decision, adminNotes = '') => {
      try {
        const res = await adminApi.orders.updateStatus(orderId, {
          orderStatus: decision === 'approved' ? 'refunded' : undefined,
          note: `Return request ${decision}. ${adminNotes}`.trim(),
        });
        if (res && res.order) {
          const normalized = normalizeAdminOrder(res.order);
          setData((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === orderId ? normalized : o)),
          }));
          return { success: true, order: normalized };
        }
      } catch (err) {
        console.error('[DataContext] handleReturnRequest failed:', err);
      }

      setData((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            returnRequest: o.returnRequest
              ? {
                  ...o.returnRequest,
                  status: decision,
                  adminNotes,
                  resolvedAt: new Date().toISOString(),
                }
              : null,
            orderStatus: decision === 'approved' ? 'refunded' : o.orderStatus,
          };
        }),
      }));
      return { success: true };
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Category Operations
  // ──────────────────────────────────────────────────────────────────────────
  const addCategory = useCallback(
    async (category) => {
      const nameVal = category instanceof FormData ? category.get('name') : category.name;
      if (nameVal) {
        const exists = data.categories.some(
          (c) => c.name.trim().toLowerCase() === String(nameVal).trim().toLowerCase()
        );
        if (exists) {
          return { success: false, error: 'A category with this name already exists.' };
        }
      }

      try {
        const res = await adminApi.categories.create(category);
        if (res && res.category) {
          setData((prev) => ({
            ...prev,
            categories: [res.category, ...prev.categories],
          }));
          return { success: true, category: res.category };
        }
      } catch (err) {
        return { success: false, error: err.message || 'Failed to create category on backend.' };
      }

      const newCategory = {
        ...(category instanceof FormData ? Object.fromEntries(category.entries()) : category),
        id: `cat-${Date.now()}`,
        slug: (nameVal || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        status: 'active',
        createdAt: new Date().toISOString().split('T')[0],
      };
      setData((prev) => ({ ...prev, categories: [newCategory, ...prev.categories] }));
      return { success: true, category: newCategory };
    },
    [data.categories]
  );

  const updateCategory = useCallback(
    async (id, updates) => {
      try {
        const res = await adminApi.categories.update(id, updates);
        if (res && res.category) {
          setData((prev) => ({
            ...prev,
            categories: prev.categories.map((c) => (c.id === id ? res.category : c)),
          }));
          return { success: true };
        }
      } catch (err) {
        return { success: false, error: err.message || 'Failed to update category.' };
      }

      setData((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
      return { success: true };
    },
    []
  );

  const deleteCategory = useCallback(
    async (id) => {
      try {
        await adminApi.categories.delete(id);
        setData((prev) => ({
          ...prev,
          categories: prev.categories.filter((c) => c.id !== id),
        }));
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message || 'Failed to delete category.' };
      }
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Subcategory Operations
  // ──────────────────────────────────────────────────────────────────────────
  const addSubcategory = useCallback(
    async (subcategory) => {
      try {
        const res = await adminApi.subcategories.create(subcategory);
        if (res && res.subcategory) {
          setData((prev) => ({
            ...prev,
            subcategories: [res.subcategory, ...prev.subcategories],
          }));
          return { success: true, subcategory: res.subcategory };
        }
      } catch (err) {
        return { success: false, error: err.message || 'Failed to create subcategory.' };
      }

      const newSub = {
        ...subcategory,
        id: `sub-${Date.now()}`,
        slug: subcategory.slug?.trim() || subcategory.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        status: subcategory.status || 'active',
        createdAt: new Date().toISOString().split('T')[0],
      };
      setData((prev) => ({ ...prev, subcategories: [newSub, ...prev.subcategories] }));
      return { success: true, subcategory: newSub };
    },
    []
  );

  const updateSubcategory = useCallback(
    async (id, updates) => {
      try {
        const res = await adminApi.subcategories.update(id, updates);
        if (res && res.subcategory) {
          setData((prev) => ({
            ...prev,
            subcategories: prev.subcategories.map((s) => (s.id === id ? res.subcategory : s)),
          }));
          return { success: true };
        }
      } catch (err) {
        return { success: false, error: err.message || 'Failed to update subcategory.' };
      }

      setData((prev) => ({
        ...prev,
        subcategories: prev.subcategories.map((s) => (s.id === id ? { ...s, ...updates } : s)),
      }));
      return { success: true };
    },
    []
  );

  const deleteSubcategory = useCallback(
    async (id) => {
      try {
        await adminApi.subcategories.delete(id);
        setData((prev) => ({
          ...prev,
          subcategories: prev.subcategories.filter((s) => s.id !== id),
        }));
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message || 'Failed to delete subcategory.' };
      }
    },
    []
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Product Operations
  // ──────────────────────────────────────────────────────────────────────────
  const addProduct = useCallback(
    async (product) => {
      try {
        const res = await adminApi.products.create(product);
        if (res && res.product) {
          setData((prev) => ({
            ...prev,
            products: [res.product, ...prev.products],
          }));
          refreshLowStockAlerts();
          return { success: true, product: res.product };
        }
        return { success: false, error: 'Server did not return created product' };
      } catch (err) {
        return { success: false, error: err.message || 'Failed to create product on backend.' };
      }
    },
    [refreshLowStockAlerts]
  );

  const updateProduct = useCallback(
    async (id, updates) => {
      try {
        const res = await adminApi.products.update(id, updates);
        if (res && res.product) {
          setData((prev) => ({
            ...prev,
            products: prev.products.map((p) => {
              const pId = p._id || p.id;
              const resId = res.product._id || res.product.id || id;
              return pId === resId ? res.product : p;
            }),
          }));
          refreshLowStockAlerts();
          return { success: true, product: res.product };
        }
        return { success: false, error: 'Server did not return updated product' };
      } catch (err) {
        return { success: false, error: err.message || 'Failed to update product on backend.' };
      }
    },
    [refreshLowStockAlerts]
  );

  const deleteProduct = useCallback(
    async (id) => {
      try {
        await adminApi.products.delete(id);
        setData((prev) => ({
          ...prev,
          products: prev.products.filter((p) => (p._id || p.id) !== id),
        }));
        refreshLowStockAlerts();
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message || 'Failed to delete product.' };
      }
    },
    [refreshLowStockAlerts]
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Inventory Adjustment
  // ──────────────────────────────────────────────────────────────────────────
  const adjustInventory = useCallback(
    async ({ productId, variantId, type, quantity, reason, notes }) => {
      const qty = parseInt(quantity, 10);
      if (isNaN(qty) || qty < 0) {
        return { success: false, error: 'Quantity must be a valid positive number.' };
      }

      try {
        const res = await adminApi.inventory.updateStock(variantId || productId, {
          quantity: qty,
          type,
          reason,
          notes,
        });

        if (res && res.success) {
          refreshAllFromBackend();
          return { success: true, newStock: res.newStock };
        }
      } catch (err) {
        console.warn('[DataContext] Backend stock update fallback:', err.message);
      }

      // Local fallback
      let previousStock = 0;
      let newStock = 0;
      const targetProduct = data.products.find((p) => p.id === productId);
      if (!targetProduct) return { success: false, error: 'Product not found.' };

      const targetVariant = targetProduct.variants?.find((v) => v.id === variantId);
      if (!targetVariant) return { success: false, error: 'Variant not found.' };

      previousStock = targetVariant.stock || 0;
      if (type === 'add') newStock = previousStock + qty;
      else if (type === 'subtract') newStock = Math.max(0, previousStock - qty);
      else if (type === 'set') newStock = qty;

      setData((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId
            ? {
                ...p,
                variants: p.variants.map((v) => (v.id === variantId ? { ...v, stock: newStock } : v)),
              }
            : p
        ),
      }));

      return { success: true, newStock };
    },
    [data.products, refreshAllFromBackend]
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Customer & Store & Offer Helpers (Preserved for full admin capability)
  // ──────────────────────────────────────────────────────────────────────────
  const addCustomer = useCallback((customer) => {
    const newCust = { ...customer, id: `cust-${Date.now()}` };
    setData((prev) => ({ ...prev, customers: [newCust, ...prev.customers] }));
    return { success: true };
  }, []);

  const updateCustomer = useCallback(async (id, updates) => {
    try {
      const res = await adminApi.customers.update(id, updates);
      if (res && res.customer) {
        setData((prev) => ({
          ...prev,
          customers: prev.customers.map((c) => (c.id === id ? { ...c, ...res.customer } : c)),
        }));
        return { success: true };
      }
    } catch (err) {
      console.warn('[DataContext] Backend customer update failed:', err.message);
      return { success: false, error: err.message || 'Failed to update customer profile.' };
    }
    setData((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
    return { success: true };
  }, []);

  const deleteCustomer = useCallback(async (id) => {
    try {
      await adminApi.customers.delete(id);
      setData((prev) => ({ ...prev, customers: prev.customers.filter((c) => c.id !== id) }));
      return { success: true };
    } catch (err) {
      console.warn('[DataContext] Backend customer delete failed:', err.message);
      return { success: false, error: err.message || 'Failed to delete customer record.' };
    }
  }, []);

  const addStore = useCallback(async (store) => {
    try {
      const res = await adminApi.stores.create(store);
      if (res && res.store) {
        setData((prev) => ({ ...prev, stores: [res.store, ...prev.stores] }));
        return { success: true, store: res.store };
      }
    } catch (err) {
      console.warn('[DataContext] Backend store create failed:', err.message);
      return { success: false, error: err.message || 'Failed to create store.' };
    }
    const newStore = { ...(store instanceof FormData ? Object.fromEntries(store.entries()) : store), id: `store-${Date.now()}` };
    setData((prev) => ({ ...prev, stores: [newStore, ...prev.stores] }));
    return { success: true };
  }, []);

  const updateStore = useCallback(async (id, updates) => {
    try {
      const res = await adminApi.stores.update(id, updates);
      if (res && res.store) {
        setData((prev) => ({
          ...prev,
          stores: prev.stores.map((s) => (s.id === id ? res.store : s)),
        }));
        return { success: true, store: res.store };
      }
    } catch (err) {
      console.warn('[DataContext] Backend store update failed:', err.message);
      return { success: false, error: err.message || 'Failed to update store.' };
    }
    setData((prev) => ({ ...prev, stores: prev.stores.map((s) => (s.id === id ? { ...s, ...(updates instanceof FormData ? Object.fromEntries(updates.entries()) : updates) } : s)) }));
    return { success: true };
  }, []);

  const deleteStore = useCallback(async (id) => {
    try {
      await adminApi.stores.delete(id);
      setData((prev) => ({ ...prev, stores: prev.stores.filter((s) => s.id !== id) }));
      return { success: true };
    } catch (err) {
      console.warn('[DataContext] Backend store delete failed:', err.message);
      return { success: false, error: err.message || 'Failed to delete store.' };
    }
  }, []);

  const addOffer = useCallback(async (offer) => {
    try {
      const res = await adminApi.offers.create(offer);
      if (res && res.offer) {
        setData((prev) => ({ ...prev, offers: [res.offer, ...prev.offers] }));
        return { success: true, offer: res.offer };
      }
      return { success: false, error: 'Server did not return offer.' };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to create offer.' };
    }
  }, []);

  const updateOffer = useCallback(async (id, updates) => {
    try {
      const res = await adminApi.offers.update(id, updates);
      if (res && res.offer) {
        setData((prev) => ({ ...prev, offers: prev.offers.map((o) => (o.id === id || o._id === id ? res.offer : o)) }));
        return { success: true };
      }
    } catch (err) {
      return { success: false, error: err.message || 'Failed to update offer.' };
    }
    setData((prev) => ({ ...prev, offers: prev.offers.map((o) => (o.id === id ? { ...o, ...updates } : o)) }));
    return { success: true };
  }, []);

  const deleteOffer = useCallback(async (id) => {
    try {
      await adminApi.offers.delete(id);
      setData((prev) => ({ ...prev, offers: prev.offers.filter((o) => o.id !== id && o._id !== id) }));
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to delete offer.' };
    }
  }, []);

  const addQRCard = useCallback((card) => {
    const newCard = { ...card, id: `qr-${Date.now()}` };
    setData((prev) => ({ ...prev, qrCards: [newCard, ...prev.qrCards] }));
    return { success: true };
  }, []);

  const updateQRCard = useCallback((id, updates) => {
    setData((prev) => ({ ...prev, qrCards: prev.qrCards.map((q) => (q.id === id ? { ...q, ...updates } : q)) }));
    return { success: true };
  }, []);

  const deleteQRCard = useCallback((id) => {
    setData((prev) => ({ ...prev, qrCards: prev.qrCards.filter((q) => q.id !== id) }));
    return { success: true };
  }, []);

  const recordQRScan = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      qrCards: prev.qrCards.map((q) => (q.id === id ? { ...q, scanCount: (q.scanCount || 0) + 1 } : q)),
    }));
  }, []);

  const recordQRClaim = useCallback((id) => {
    setData((prev) => ({
      ...prev,
      qrCards: prev.qrCards.map((q) => (q.id === id ? { ...q, claimCount: (q.claimCount || 0) + 1 } : q)),
    }));
  }, []);

  // CMS Content
  const updateHomepageContent = useCallback((c) => setData((p) => ({ ...p, homepageContent: c })), []);
  const updateAboutContent = useCallback((c) => setData((p) => ({ ...p, aboutContent: c })), []);
  const updateContactContent = useCallback((c) => setData((p) => ({ ...p, contactContent: c })), []);
  const updatePrivacyContent = useCallback((c) => setData((p) => ({ ...p, privacyContent: c })), []);
  const updateTermsContent = useCallback((c) => setData((p) => ({ ...p, termsContent: c })), []);
  const updateShippingContent = useCallback((c) => setData((p) => ({ ...p, shippingContent: c })), []);
  const updateReturnContent = useCallback((c) => setData((p) => ({ ...p, returnContent: c })), []);
  const addFAQ = useCallback((f) => setData((p) => ({ ...p, faqs: [...p.faqs, { ...f, id: `faq-${Date.now()}` }] })), []);
  const updateFAQ = useCallback((id, u) => setData((p) => ({ ...p, faqs: p.faqs.map((f) => (f.id === id ? { ...f, ...u } : f)) })), []);
  const deleteFAQ = useCallback((id) => setData((p) => ({ ...p, faqs: p.faqs.filter((f) => f.id !== id) })), []);
  const reorderFAQs = useCallback((faqs) => setData((p) => ({ ...p, faqs })), []);
  const updateFooterContent = useCallback((c) => setData((p) => ({ ...p, footerContent: c })), []);
  const updateSettings = useCallback((s) => setData((p) => ({ ...p, settings: s })), []);

  // Reset
  const resetAllData = useCallback(() => {
    refreshAllFromBackend();
  }, [refreshAllFromBackend]);

  // Query helpers
  const getCategoryName = useCallback((id) => data.categories.find((c) => c.id === id)?.name || 'Uncategorized', [data.categories]);
  const getSubcategoryName = useCallback((id) => data.subcategories.find((s) => s.id === id)?.name || 'None', [data.subcategories]);
  const getCustomerOrders = useCallback((customerId) => data.orders.filter((o) => o.customerId === customerId), [data.orders]);
  const getCategoryProductCount = useCallback((categoryId) => data.products.filter((p) => p.categoryId === categoryId).length, [data.products]);
  const getSubcategoryProductCount = useCallback((subcategoryId) => data.products.filter((p) => p.subcategoryId === subcategoryId).length, [data.products]);

  const getCustomerStats = useCallback(
    (customerId) => {
      const custOrders = data.orders.filter((o) => o.customerId === customerId);
      const completed = custOrders.filter((o) => o.orderStatus !== 'cancelled');
      const totalSpent = completed.reduce((sum, o) => sum + (o.total || 0), 0);
      return {
        orderCount: custOrders.length,
        totalSpent,
        lastOrderDate: custOrders.length > 0 ? custOrders[0].date : null,
      };
    },
    [data.orders]
  );

  return (
    <DataContext.Provider
      value={{
        ...data,
        loading,
        dashboardMetrics,
        refreshOrders,
        refreshAllFromBackend,

        // Categories
        addCategory,
        updateCategory,
        deleteCategory,
        getCategoryName,
        getCategoryProductCount,

        // Subcategories
        addSubcategory,
        updateSubcategory,
        deleteSubcategory,
        getSubcategoryName,
        getSubcategoryProductCount,

        // Products & Variants
        addProduct,
        updateProduct,
        deleteProduct,

        // Inventory & Live Low-Stock Alerts
        adjustInventory,
        lowStockAlerts,
        lowStockSummary,
        lowStockLoading,
        lowStockLastUpdated,
        refreshLowStockAlerts,

        // Orders
        updateOrderStatus,
        updateOrderShipping,
        handleReturnRequest,

        // Customers
        addCustomer,
        updateCustomer,
        deleteCustomer,
        getCustomerOrders,
        getCustomerStats,

        // Stores
        addStore,
        updateStore,
        deleteStore,

        // Offers
        addOffer,
        updateOffer,
        deleteOffer,

        // QR Cards
        addQRCard,
        updateQRCard,
        deleteQRCard,
        recordQRScan,
        recordQRClaim,

        // Content
        updateHomepageContent,
        updateAboutContent,
        updateContactContent,
        updatePrivacyContent,
        updateTermsContent,
        updateShippingContent,
        updateReturnContent,
        addFAQ,
        updateFAQ,
        deleteFAQ,
        reorderFAQs,
        updateFooterContent,
        updateSettings,

        resetAllData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
