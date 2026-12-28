// =============================================================================
// KILLEON BAGS ADMIN — DEMO DATA
// All data below is clearly labelled as demonstration data only.
// Replace with real API calls when a backend is available.
// =============================================================================

// ─── Dashboard Metrics ───────────────────────────────────────────────────────
export const DEMO_METRICS = {
  totalProducts: 48,
  totalCategories: 6,
  totalOrders: 312,
  totalCustomers: 189,
  totalRevenue: 584270,     // in INR
  pendingOrders: 14,
  lowStockProducts: 7,
  activeOffers: 3,
};

// ─── Recent Orders ────────────────────────────────────────────────────────────
export const DEMO_RECENT_ORDERS = [
  {
    id: 'KB-0312',
    customer: 'Priya Sharma',
    email: 'priya.sharma@email.com',
    date: '2026-10-19',
    items: 2,
    total: 4998,
    status: 'pending',
    payment: 'UPI',
  },
  {
    id: 'KB-0311',
    customer: 'Arjun Mehta',
    email: 'arjun.mehta@email.com',
    date: '2026-10-18',
    items: 1,
    total: 3499,
    status: 'processing',
    payment: 'Credit Card',
  },
  {
    id: 'KB-0310',
    customer: 'Neha Gupta',
    email: 'neha.gupta@email.com',
    date: '2026-10-18',
    items: 3,
    total: 8297,
    status: 'shipped',
    payment: 'Net Banking',
  },
  {
    id: 'KB-0309',
    customer: 'Ravi Patel',
    email: 'ravi.patel@email.com',
    date: '2026-10-17',
    items: 1,
    total: 2799,
    status: 'delivered',
    payment: 'UPI',
  },
  {
    id: 'KB-0308',
    customer: 'Sonia Bose',
    email: 'sonia.bose@email.com',
    date: '2026-10-17',
    items: 2,
    total: 5598,
    status: 'delivered',
    payment: 'Credit Card',
  },
  {
    id: 'KB-0307',
    customer: 'Kiran Rao',
    email: 'kiran.rao@email.com',
    date: '2026-10-16',
    items: 1,
    total: 1999,
    status: 'cancelled',
    payment: 'COD',
  },
];

// ─── Low Stock Products ───────────────────────────────────────────────────────
export const DEMO_LOW_STOCK = [
  { id: 'P001', name: 'The Classic Tote – Mocha Brown', sku: 'KB-TOT-001-MOC', stock: 2, threshold: 5, category: 'Tote Bags' },
  { id: 'P002', name: 'Mini Satchel – Ivory Cream', sku: 'KB-SAT-003-IVO', stock: 3, threshold: 5, category: 'Satchels' },
  { id: 'P003', name: 'Quilted Clutch – Dark Chocolate', sku: 'KB-CLT-007-DCH', stock: 1, threshold: 5, category: 'Clutches' },
  { id: 'P004', name: 'Bucket Bag – Caramel', sku: 'KB-BKT-002-CAR', stock: 4, threshold: 5, category: 'Bucket Bags' },
  { id: 'P005', name: 'Crossbody – Tan', sku: 'KB-CRB-005-TAN', stock: 2, threshold: 5, category: 'Crossbody' },
];

// ─── Recent Activity ──────────────────────────────────────────────────────────
export const DEMO_ACTIVITY = [
  { id: 1, type: 'order',   text: 'New order KB-0312 placed by Priya Sharma',    time: '5 min ago'  },
  { id: 2, type: 'product', text: 'Classic Tote stock updated to 2 units',        time: '22 min ago' },
  { id: 3, type: 'order',   text: 'Order KB-0310 marked as Shipped',              time: '1 hr ago'   },
  { id: 4, type: 'offer',   text: 'Festive Sale offer activated (20% off)',        time: '3 hr ago'   },
  { id: 5, type: 'customer',text: 'New customer registered: kiran.rao@email.com', time: '5 hr ago'   },
  { id: 6, type: 'order',   text: 'Order KB-0307 cancelled by customer',          time: '8 hr ago'   },
];

// ─── Sales Chart Data (last 7 days) ──────────────────────────────────────────
export const DEMO_SALES_CHART = [
  { day: 'Mon', orders: 8,  revenue: 22400 },
  { day: 'Tue', orders: 12, revenue: 38760 },
  { day: 'Wed', orders: 6,  revenue: 17200 },
  { day: 'Thu', orders: 15, revenue: 47300 },
  { day: 'Fri', orders: 20, revenue: 65800 },
  { day: 'Sat', orders: 18, revenue: 57900 },
  { day: 'Sun', orders: 10, revenue: 31200 },
];

// ─── Categories (sample) ─────────────────────────────────────────────────────
export const DEMO_CATEGORIES = [
  { id: 'cat-001', name: 'Tote Bags',     slug: 'tote-bags',     products: 12, status: 'active' },
  { id: 'cat-002', name: 'Satchels',      slug: 'satchels',      products: 8,  status: 'active' },
  { id: 'cat-003', name: 'Clutches',      slug: 'clutches',      products: 9,  status: 'active' },
  { id: 'cat-004', name: 'Crossbody',     slug: 'crossbody',     products: 7,  status: 'active' },
  { id: 'cat-005', name: 'Bucket Bags',   slug: 'bucket-bags',   products: 6,  status: 'active' },
  { id: 'cat-006', name: 'Travel Bags',   slug: 'travel-bags',   products: 6,  status: 'draft'  },
];

// ─── Products (sample) ───────────────────────────────────────────────────────
export const DEMO_PRODUCTS = [];

// ─── Customers (sample) ──────────────────────────────────────────────────────
export const DEMO_CUSTOMERS = [
  { id: 'C001', name: 'Priya Sharma',  email: 'priya.sharma@email.com',  orders: 4,  totalSpent: 12996, joinedAt: '2026-07-14', status: 'active' },
  { id: 'C002', name: 'Arjun Mehta',   email: 'arjun.mehta@email.com',   orders: 2,  totalSpent: 6998,  joinedAt: '2026-08-02', status: 'active' },
  { id: 'C003', name: 'Neha Gupta',    email: 'neha.gupta@email.com',    orders: 7,  totalSpent: 22430, joinedAt: '2026-06-22', status: 'active' },
  { id: 'C004', name: 'Ravi Patel',    email: 'ravi.patel@email.com',    orders: 1,  totalSpent: 2799,  joinedAt: '2026-10-17', status: 'active' },
  { id: 'C005', name: 'Sonia Bose',    email: 'sonia.bose@email.com',    orders: 3,  totalSpent: 9997,  joinedAt: '2026-09-05', status: 'active' },
  { id: 'C006', name: 'Kiran Rao',     email: 'kiran.rao@email.com',     orders: 1,  totalSpent: 0,     joinedAt: '2026-10-16', status: 'active' },
];

// ─── Active Offers ────────────────────────────────────────────────────────────
export const DEMO_OFFERS = [
  { id: 'OFF-001', name: 'Festive Sale',      code: 'FEST20',   type: 'percent',   value: 20, usageCount: 34, status: 'active',   expiry: '2026-10-25' },
  { id: 'OFF-002', name: 'First Order Flat',  code: 'FIRST200', type: 'flat',      value: 200, usageCount: 12, status: 'active',  expiry: '2026-12-31' },
  { id: 'OFF-003', name: 'New Arrivals 10%',  code: 'NEW10',    type: 'percent',   value: 10, usageCount: 8,  status: 'active',   expiry: '2026-11-15' },
];

// ─── Order status map ─────────────────────────────────────────────────────────
export const ORDER_STATUS_MAP = {
  pending:    { label: 'Pending',    css: 'status-warning'  },
  processing: { label: 'Processing', css: 'status-info'     },
  shipped:    { label: 'Shipped',    css: 'status-info'     },
  delivered:  { label: 'Delivered',  css: 'status-success'  },
  cancelled:  { label: 'Cancelled',  css: 'status-error'    },
  refunded:   { label: 'Refunded',   css: 'status-neutral'  },
};

// ─── Admin profile (demo) ─────────────────────────────────────────────────────
export const DEMO_ADMIN = {
  name: 'Admin User',
  email: 'admin@killeonbags.com',
  role: 'Super Admin',
  initials: 'AU',
};
