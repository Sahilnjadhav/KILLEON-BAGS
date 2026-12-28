/**
 * Central API Client for KILLEON BAGS Administrator Dashboard
 * Connects React admin panel directly to Node.js/Express backend API.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const ADMIN_TOKEN_KEY = 'killeon_admin_token';
const ADMIN_USER_KEY = 'killeon_admin_user';

export function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminAuth(token, user) {
  if (token) {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  }
  if (user) {
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(ADMIN_USER_KEY);
  }
}

export function getAdminUser() {
  try {
    const raw = localStorage.getItem(ADMIN_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAdminAuth() {
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = {
    ...options.headers,
  };

  const token = getAdminToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const config = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(url, config);

    // If 401 or 403 on admin routes
    if (response.status === 401 && token) {
      console.warn('[Admin API] Admin token expired or invalid.');
      clearAdminAuth();
      // Optional: redirect to login if not already on login
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data.message || `Request failed with status ${response.status}`;
      const validationDetails = Array.isArray(data.errors) && data.errors.length
        ? `: ${data.errors.join('; ')}`
        : '';
      const err = new Error(`${errorMsg}${validationDetails}`);
      err.status = response.status;
      err.data = data;
      if (data.errors) {
        console.error('[Admin API Validation Details]', data.errors);
      }
      throw err;
    }

    return data;
  } catch (error) {
    console.error(`[Admin API Error] ${options.method || 'GET'} ${endpoint}:`, error.message);
    throw error;
  }
}

export const adminApi = {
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

  patch: (endpoint, body) =>
    request(endpoint, {
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),

  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),

  // 1. Auth Service
  auth: {
    login: (credentials) => adminApi.post('/auth/admin/login', credentials),
    getMe: () => adminApi.get('/auth/me'),
    changePassword: (passwords) => adminApi.put('/auth/change-password', passwords),
  },

  // 2. Dashboard Service
  dashboard: {
    getMetrics: () => adminApi.get('/admin/dashboard'),
  },

  // 3. Products Service
  products: {
    getAll: (params = {}) => adminApi.get('/products', { all: 'true', ...params }),
    getById: (id) => adminApi.get(`/products/${id}`),
    create: (productData) => adminApi.post('/products', productData),
    update: (id, productData) => adminApi.put(`/products/${id}`, productData),
    delete: (id) => adminApi.delete(`/products/${id}`),
  },

  // 4. Categories Service
  categories: {
    getAll: (params = {}) => adminApi.get('/categories', params),
    getById: (id) => adminApi.get(`/categories/${id}`),
    create: (data) => adminApi.post('/categories', data),
    update: (id, data) => adminApi.put(`/categories/${id}`, data),
    delete: (id) => adminApi.delete(`/categories/${id}`),
  },

  // 5. Subcategories Service
  subcategories: {
    getAll: (params = {}) => adminApi.get('/subcategories', params),
    getById: (id) => adminApi.get(`/subcategories/${id}`),
    create: (data) => adminApi.post('/subcategories', data),
    update: (id, data) => adminApi.put(`/subcategories/${id}`, data),
    delete: (id) => adminApi.delete(`/subcategories/${id}`),
  },

  // 6. Orders Service
  orders: {
    getAll: (params = {}) => adminApi.get('/orders', params),
    getById: (id) => adminApi.get(`/orders/${id}`),
    updateStatus: (id, data) => adminApi.put(`/orders/${id}/status`, data),
    cancel: (id, reason) => adminApi.put(`/orders/${id}/cancel`, { reason }),
  },

  // 7. Customers Service
  customers: {
    getAll: (params = {}) => adminApi.get('/customers', params),
    getById: (id) => adminApi.get(`/customers/${id}`),
    update: (id, data) => adminApi.put(`/customers/${id}`, data),
    delete: (id) => adminApi.delete(`/customers/${id}`),
  },

  // 8. Coupons Service
  coupons: {
    getAll: (params = {}) => adminApi.get('/coupons', params),
    getById: (id) => adminApi.get(`/coupons/${id}`),
    create: (data) => adminApi.post('/coupons', data),
    update: (id, data) => adminApi.put(`/coupons/${id}`, data),
    delete: (id) => adminApi.delete(`/coupons/${id}`),
    getStatus: (code) => adminApi.get(`/coupons/status/${encodeURIComponent(code)}`),
    getRedemptions: (id) => adminApi.get(`/coupons/${id}/redemptions`),
    validate: (code, subtotal, categoryIds = []) => adminApi.post('/coupons/validate', { code, subtotal, categoryIds }),
    // Campaign management
    campaigns: {
      getAll: () => adminApi.get('/coupons/campaigns'),
      create: (data) => adminApi.post('/coupons/campaigns', data),
      update: (id, data) => adminApi.put(`/coupons/campaigns/${id}`, data),
      delete: (id) => adminApi.delete(`/coupons/campaigns/${id}`),
    },
  },

  // 9. Offers & QR Passes Service
  offers: {
    getAll: (params = {}) => adminApi.get('/offers', params),
    getById: (id) => adminApi.get(`/offers/${id}`),
    create: (data) => adminApi.post('/offers', data),
    update: (id, data) => adminApi.put(`/offers/${id}`, data),
    delete: (id) => adminApi.delete(`/offers/${id}`),
  },

  // 10. Inventory Service
  inventory: {
    get: (params = {}) => adminApi.get('/inventory', params),
    getLowStock: (threshold = 3) => adminApi.get('/inventory/low-stock', { threshold }),
    getLogs: (params = {}) => adminApi.get('/inventory/logs', params),
    updateStock: (variantId, data) => adminApi.put(`/inventory/${variantId}`, data),
  },

  // 11. Stores Service
  stores: {
    getAll: (params = {}) => adminApi.get('/stores', params),
    getById: (id) => adminApi.get(`/stores/${id}`),
    create: (data) => adminApi.post('/stores', data),
    update: (id, data) => adminApi.put(`/stores/${id}`, data),
    delete: (id) => adminApi.delete(`/stores/${id}`),
  },

  // 12. CMS Website Content Service
  content: {
    getAll: () => adminApi.get('/content'),
    get: (key) => adminApi.get(`/content/${key}`),
    update: (key, data) => adminApi.put(`/content/${key}`, data),
  },

  // 13. QR Campaign Management Service
  qrCampaigns: {
    getAll: (params = {}) => adminApi.get('/offers/campaigns', params),
    getById: (id) => adminApi.get(`/offers/campaign/${id}`),
    create: (data) => {
      if (data instanceof FormData) return adminApi.post('/offers/campaigns', data);
      return adminApi.post('/offers/campaigns', data);
    },
    update: (id, data) => adminApi.put(`/offers/campaign/${id}`, data),
    setStatus: (id, status) => adminApi.patch(`/offers/${id}/status`, { status }),
    delete: (id) => adminApi.delete(`/offers/campaign/${id}`),
    getQRImage: (id) => `${API_BASE_URL}/offers/${id}/qr`,
    getDownloadQR: (id) => `${API_BASE_URL}/offers/${id}/download-qr`,
    getAnalytics: (id, params = {}) => adminApi.get(`/offers/${id}/analytics`, params),
    getAnalyticsSummary: () => adminApi.get('/offers/analytics/summary'),
    getRedemptions: (id, params = {}) => adminApi.get(`/offers/${id}/redemptions`, params),
  },

  // 14. Image Upload Service
  upload: {
    single: (file, folder = 'killeon-bags/website-content') => {
      const formData = new FormData();
      formData.append('image', file);
      if (folder) formData.append('folder', folder);
      return adminApi.post('/upload/single', formData);
    },
    multiple: (files, folder = 'killeon-bags/products') => {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append('images', f));
      if (folder) formData.append('folder', folder);
      return adminApi.post('/upload/multiple', formData);
    },
  },
};

export default adminApi;
