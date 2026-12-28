/**
 * Central API Client for KILLEON BAGS Customer Website
 * Connects React frontend directly to the Node.js/Express backend API.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'killeon_customer_token';
const GUEST_ID_KEY = 'killeon_guest_id';

/**
 * Retrieve or generate a persistent guest identifier for unauthenticated cart/wishlist
 */
export function getGuestId() {
  let guestId = localStorage.getItem(GUEST_ID_KEY);
  if (!guestId) {
    guestId = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(GUEST_ID_KEY, guestId);
  }
  return guestId;
}

/**
 * Token management helpers
 */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function removeToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Core HTTP fetch wrapper with authorization, headers, and error handling
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = {
    'x-guest-id': getGuestId(),
    ...options.headers,
  };

  // Add Authorization header if token exists
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Set Content-Type only if not sending FormData
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const config = {
    ...options,
    headers,
    cache: (options.method || 'GET').toUpperCase() === 'GET' ? 'no-store' : options.cache,
  };

  try {
    const response = await fetch(url, config);

    // Handle 401 Unauthorized (expired or invalid token)
    if (response.status === 401 && token) {
      console.warn('[API] Customer session expired or invalid. Clearing token.');
      removeToken();
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.message || `Request failed with status ${response.status}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (error) {
    console.error(`[API Error] ${options.method || 'GET'} ${endpoint}:`, error.message);
    throw error;
  }
}

/**
 * API methods organized by resource
 */
export const api = {
  // HTTP Methods
  get: (endpoint, params) => {
    let query = '';
    if (params && Object.keys(params).length > 0) {
      const cleanParams = Object.entries(params)
        .filter(([_, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');
      if (cleanParams) query = `?${cleanParams}`;
    }
    return request(`${endpoint}${query}`, { method: 'GET' });
  },

  post: (endpoint, body) =>
    request(endpoint, {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),

  put: (endpoint, body) =>
    request(endpoint, {
      method: 'PUT',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),

  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),

  // 1. Auth Service
  auth: {
    register: (userData) => api.post('/auth/register', userData),
    login: (credentials) => api.post('/auth/login', credentials),
    getMe: () => api.get('/auth/me'),
    updateProfile: (profileData) => api.put('/auth/profile', profileData),
    changePassword: (passwords) => api.put('/auth/change-password', passwords),
  },

  // 1b. Customer Addresses Service
  addresses: {
    getAll: () => api.get('/addresses'),
    getById: (id) => api.get(`/addresses/${id}`),
    create: (data) => api.post('/addresses', data),
    update: (id, data) => api.put(`/addresses/${id}`, data),
    delete: (id) => api.delete(`/addresses/${id}`),
    setDefault: (id) => api.patch(`/addresses/${id}/default`),
  },

  // 2. Product Service
  products: {
    getAll: (params = {}) => api.get('/products', params),
    getById: (id) => api.get(`/products/${id}`),
    getBySlug: (slug) => api.get(`/products/slug/${slug}`),
  },

  // 3. Category Service
  categories: {
    getAll: () => api.get('/categories'),
    getById: (id) => api.get(`/categories/${id}`),
    getSubcategories: (params = {}) => api.get('/subcategories', params),
  },

  // 4. Cart Service
  cart: {
    get: () => api.get('/cart'),
    add: (itemData) => api.post('/cart', itemData),
    updateQuantity: (itemId, quantity) => api.put(`/cart/${itemId}`, { quantity }),
    removeItem: (itemId) => api.delete(`/cart/${itemId}`),
    clear: () => api.delete('/cart'),
  },

  // 5. Wishlist Service
  wishlist: {
    get: () => api.get('/wishlist'),
    add: (productId) => api.post('/wishlist', { productId }),
    remove: (productId) => api.delete(`/wishlist/${productId}`),
    clear: () => api.delete('/wishlist'),
  },

  // 6. Order Service
  orders: {
    create: (orderData) => api.post('/orders', orderData),
    getMyOrders: () => api.get('/orders/my-orders'),
    getById: (id) => api.get(`/orders/${id}`),
    cancel: (id, reason) => api.put(`/orders/${id}/cancel`, { reason }),
    requestReturn: (id, reason) => api.put(`/orders/${id}/return`, { reason }),
  },

  // 7. Coupon Service
  coupons: {
    getAll: () => api.get('/coupons'),
    getStatus: (code) => api.get(`/coupons/status/${encodeURIComponent(code)}`),
    validate: (code, subtotal, categoryIds = []) =>
      api.post('/coupons/validate', { code, subtotal, categoryIds }),
  },

  // 8. Offers & QR Passes Service
  offers: {
    getAll: (params = {}) => api.get('/offers', params),
    getById: (id) => api.get(`/offers/${id}`),
    claim: (id) => api.post(`/offers/${id}/claim`),
  },

  // 9. Store Locator Service
  stores: {
    getAll: (params = {}) => api.get('/stores', params),
    getById: (id) => api.get(`/stores/${id}`),
  },

  // 10. CMS Website Content Service
  content: {
    get: (key) => api.get(`/content/${key}`),
    getAll: () => api.get('/content'),
  },
};

export default api;
