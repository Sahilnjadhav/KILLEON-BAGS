import { storageService } from './storageService.js';
import api from './api.js';

const ORDERS_CACHE_KEY = 'killeon_customer_orders_cache';

export const ORDER_STATUSES = {
  PLACED: 'Placed',
  CONFIRMED: 'Confirmed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

function normalizeStatus(status) {
  if (!status) return ORDER_STATUSES.PLACED;
  const s = String(status).trim().toLowerCase();
  if (s === 'placed' || s === 'pending') return ORDER_STATUSES.PLACED;
  if (s === 'confirmed' || s === 'processing') return ORDER_STATUSES.CONFIRMED;
  if (s === 'shipped') return ORDER_STATUSES.SHIPPED;
  if (s === 'out for delivery' || s === 'out_for_delivery') return ORDER_STATUSES.OUT_FOR_DELIVERY;
  if (s === 'delivered') return ORDER_STATUSES.DELIVERED;
  if (s === 'cancelled') return ORDER_STATUSES.CANCELLED;
  return status;
}

export function normalizeOrder(order) {
  if (!order) return null;
  const id = order.orderNumber || order.id || order._id;
  const createdAt = order.date || order.createdAt || new Date().toISOString();
  const status = normalizeStatus(order.orderStatus || order.status);

  const subtotal = Number(order.pricing?.subtotal ?? order.subtotal ?? 0);
  const discount = Number(order.pricing?.discount ?? order.discount ?? 0);
  const shipping = Number(order.pricing?.shipping ?? order.shippingFee ?? 0);
  const total = Number(order.pricing?.total ?? order.total ?? 0);
  const couponCode = order.pricing?.couponCode ?? order.couponCode ?? null;

  return {
    ...order,
    id,
    orderNumber: id,
    createdAt,
    status,
    orderStatus: status,
    paymentMethod: order.paymentMethod || 'Cash on Delivery (COD)',
    paymentStatus: order.paymentStatus || 'Pending Delivery',
    pricing: {
      subtotal,
      shipping,
      discount,
      total,
      couponCode,
    },
    items: (order.items || []).map((item) => {
      const price = Number(item.price ?? item.purchasePrice ?? item.discountedPrice ?? 0);
      const mrp = Number(item.mrp ?? item.comparePrice ?? item.originalPrice ?? price);
      return {
        ...item,
        id: item.productId || item.id || 'item',
        productId: item.productId || item.id,
        name: item.name || item.productName || 'Product',
        slug: item.slug || '',
        brand: item.brand || 'KILLEON Atelier',
        selectedColor: item.selectedColor || item.colorName || item.color || 'Default',
        color: item.selectedColor || item.colorName || item.color || 'Default',
        style: item.style || item.styleName || '',
        sku: item.sku || '',
        price,
        mrp,
        quantity: item.quantity || 1,
        imageUrl: item.imageUrl || item.image || '',
      };
    }),
    shippingAddress: order.shippingAddress || {},
    timeline:
      Array.isArray(order.timeline) && order.timeline.length > 0
        ? order.timeline.map((t) => ({
            ...t,
            status: normalizeStatus(t.status),
          }))
        : [
            {
              status: ORDER_STATUSES.PLACED,
              timestamp: createdAt,
              note: `Order received and confirmed via ${order.paymentMethod || 'Cash on Delivery'}`,
            },
          ],
  };
}

let memoryOrders = null;

function getCachedOrders() {
  if (memoryOrders !== null) return memoryOrders;
  const stored = storageService.get(ORDERS_CACHE_KEY, []);
  memoryOrders = Array.isArray(stored) ? stored.map(normalizeOrder) : [];
  return memoryOrders;
}

function setCachedOrders(orders) {
  memoryOrders = orders;
  storageService.set(ORDERS_CACHE_KEY, orders);
}

export const orderService = {
  /**
   * Synchronous getter from local memory cache
   */
  getOrders() {
    return getCachedOrders();
  },

  /**
   * Fetch authenticated user's orders from backend MongoDB
   */
  async fetchMyOrders() {
    try {
      const res = await api.orders.getMyOrders();
      if (res && res.orders) {
        const normalized = res.orders.map(normalizeOrder);
        setCachedOrders(normalized);
        return normalized;
      }
      return getCachedOrders();
    } catch (err) {
      console.warn('[orderService] fetchMyOrders failed, returning local cache:', err.message);
      return getCachedOrders();
    }
  },

  /**
   * Fetch single order details by ID from backend or cache
   */
  async fetchOrderById(orderId) {
    if (!orderId) return null;
    const cleanId = String(orderId).trim();
    try {
      const res = await api.orders.getById(cleanId);
      if (res && res.order) {
        const normalized = normalizeOrder(res.order);
        // Update item in local cache
        const current = getCachedOrders();
        const existingIdx = current.findIndex((o) => o.id === normalized.id);
        if (existingIdx >= 0) {
          current[existingIdx] = normalized;
        } else {
          current.unshift(normalized);
        }
        setCachedOrders([...current]);
        return normalized;
      }
    } catch (err) {
      console.warn(`[orderService] fetchOrderById(${cleanId}) failed:`, err.message);
    }
    return this.getOrderById(cleanId);
  },

  /**
   * Synchronous order lookup from cache
   */
  getOrderById(orderId) {
    if (!orderId) return null;
    const cleanId = String(orderId).trim();
    const orders = getCachedOrders();
    return orders.find((o) => o.id === cleanId || o.orderNumber === cleanId) || null;
  },

  /**
   * Create an order via backend API
   */
  async createOrder({
    items,
    shippingAddress,
    paymentMethod,
    pricing,
    notes = '',
    customerEmail,
    customerName,
    customerPhone,
  }) {
    if (!items || items.length === 0) {
      throw new Error('Order items cannot be empty.');
    }

    const payload = {
      items: items.map((item) => ({
        productId: item.productId || item.id,
        variantId: item.variantId || null,
        name: item.name || item.title || 'Product',
        slug: item.slug || '',
        quantity: item.quantity || 1,
        color: item.selectedColor || item.color || 'Default',
        selectedColor: item.selectedColor || item.color || 'Default',
        colorName: item.colorName || item.selectedColor || item.color || 'Default',
        style: item.style || '',
        styleName: item.style || '',
        sku: item.sku || '',
        price: item.price,
      })),
      shippingAddress: {
        fullName: shippingAddress.fullName || customerName || '',
        phone: shippingAddress.phone || customerPhone || '',
        houseBuilding: shippingAddress.houseBuilding || '',
        street: shippingAddress.street || '',
        locality: shippingAddress.locality || '',
        city: shippingAddress.city || '',
        state: shippingAddress.state || '',
        pincode: shippingAddress.pincode || '',
        landmark: shippingAddress.landmark || '',
      },
      customerName: customerName || shippingAddress.fullName,
      customerEmail: customerEmail || '',
      customerPhone: customerPhone || shippingAddress.phone,
      paymentMethod,
      couponCode: pricing?.appliedCouponCode || pricing?.couponCode || null,
      shippingNotes: notes,
    };

    const res = await api.orders.create(payload);
    if (!res || !res.order) {
      throw new Error(res?.message || 'Failed to place order.');
    }

    const newOrder = normalizeOrder(res.order);
    const existingOrders = getCachedOrders();
    setCachedOrders([newOrder, ...existingOrders.filter((o) => o.id !== newOrder.id)]);

    return newOrder;
  },

  /**
   * Cancel an order via backend API
   */
  async cancelOrder(orderId, reason = 'Cancelled by customer') {
    const res = await api.orders.cancel(orderId, reason);
    const updatedOrder = normalizeOrder(res.order || { id: orderId, status: ORDER_STATUSES.CANCELLED });

    const existingOrders = getCachedOrders();
    const updatedOrders = existingOrders.map((o) => (o.id === orderId ? updatedOrder : o));
    setCachedOrders(updatedOrders);

    return updatedOrder;
  },

  /**
   * Clear cached orders (used on logout)
   */
  clearCache() {
    memoryOrders = [];
    storageService.remove(ORDERS_CACHE_KEY);
  },
};
