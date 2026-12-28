import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Package,
  Tag,
  ShoppingCart,
  Users,
  IndianRupee,
  Clock,
  AlertTriangle,
  AlertOctagon,
  XCircle,
  TicketPercent,
  TrendingUp,
  Activity,
  ArrowUpRight,
  ExternalLink,
  RefreshCw,
  UserPlus,
  BarChart3,
  Plus,
} from 'lucide-react';

import { formatINR, formatDate, getStockAlertMeta } from '../utils/helpers';
import StatusBadge from '../components/common/StatusBadge';
import { useAdmin } from '../context/AdminContext';
import { useData } from '../context/DataContext';

// ─── Clickable Stat Card Configuration ───────────────────

const STAT_CARDS = [
  {
    label: 'Total Products',
    key: 'totalProducts',
    icon: Package,
    iconClass: 'stat-card-icon-brown',
    meta: 'Manage product catalogue',
    to: '/products',
  },
  {
    label: 'Total Categories',
    key: 'totalCategories',
    icon: Tag,
    iconClass: 'stat-card-icon-brown',
    meta: 'Browse top-level categories',
    to: '/categories',
  },
  {
    label: 'Total Orders',
    key: 'totalOrders',
    icon: ShoppingCart,
    iconClass: 'stat-card-icon-green',
    meta: 'View all store orders',
    to: '/orders',
  },
  {
    label: 'Total Customers',
    key: 'totalCustomers',
    icon: Users,
    iconClass: 'stat-card-icon-green',
    meta: 'Registered customer accounts',
    to: '/customers',
  },
  {
    label: 'Total Revenue',
    key: 'totalRevenue',
    icon: IndianRupee,
    iconClass: 'stat-card-icon-brown',
    format: 'currency',
    meta: 'Non-cancelled order total',
    to: '/orders',
  },
  {
    label: 'Pending Orders',
    key: 'pendingOrders',
    icon: Clock,
    iconClass: 'stat-card-icon-yellow',
    meta: 'Filter pending & placed',
    to: '/orders?status=pending',
  },
  {
    label: 'Low Stock Products',
    key: 'lowStockProducts',
    icon: AlertTriangle,
    iconClass: 'stat-card-icon-red',
    meta: 'Items below 3 units',
    to: '/inventory?level=low-stock',
  },
  {
    label: 'Active Offers',
    key: 'activeOffers',
    icon: TicketPercent,
    iconClass: 'stat-card-icon-info',
    meta: 'Coupons & promotions',
    to: '/offers',
  },
];

const PERIOD_OPTIONS = [
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '12m', label: 'Last 12 Months' },
];

function toLocalDateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function toLocalMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatCompactINR(val) {
  const num = Number(val) || 0;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}k`;
  return `₹${num}`;
}

// ─── Custom Chart Tooltip ────────────────────────────────

function SalesChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="dashboard-chart-tooltip">
      <div className="dashboard-chart-tooltip-date">{point.fullLabel}</div>
      <div className="dashboard-chart-tooltip-row">
        <span>Revenue</span>
        <strong>{formatINR(point.revenue)}</strong>
      </div>
      <div className="dashboard-chart-tooltip-row">
        <span>Orders</span>
        <strong>{point.orders}</strong>
      </div>
    </div>
  );
}

// ─── Activity Feed Icon ──────────────────────────────────

function ActivityIcon({ type }) {
  const map = {
    order: { icon: ShoppingCart, color: 'var(--color-info)' },
    product: { icon: Package, color: 'var(--color-warning)' },
    offer: { icon: TicketPercent, color: 'var(--color-success)' },
    customer: { icon: Users, color: 'var(--color-warm-accent)' },
  };
  const cfg = map[type] || map.order;
  const Icon = cfg.icon;

  return (
    <div
      className="activity-icon"
      style={{ backgroundColor: `${cfg.color}18`, color: cfg.color }}
    >
      <Icon size={13} />
    </div>
  );
}

// ─── Main Dashboard ──────────────────────────────────────

const EMPTY_LIST = [];

export default function DashboardPage() {
  const { adminUser } = useAdmin();
  const data = useData();

  const orders = data?.orders ?? EMPTY_LIST;
  const products = data?.products ?? EMPTY_LIST;
  const categories = data?.categories ?? EMPTY_LIST;
  const customers = data?.customers ?? EMPTY_LIST;
  const offers = data?.offers ?? EMPTY_LIST;
  const lowStockAlerts = data?.lowStockAlerts ?? EMPTY_LIST;
  const lowStockSummary = data?.lowStockSummary || {
    outOfStockCount: 0,
    criticalStockCount: 0,
    lowStockCount: 0,
  };
  const isLoading = Boolean(data?.loading);
  const refreshAllFromBackend = data?.refreshAllFromBackend;

  const [period, setPeriod] = useState('7d');
  const [chartView, setChartView] = useState('both'); // 'both' | 'revenue' | 'orders'
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [syncError, setSyncError] = useState('');

  const adminFirstName = (adminUser?.name || 'Administrator').split(' ')[0];

  const handleRefresh = async () => {
    if (!refreshAllFromBackend) return;
    setIsRefreshing(true);
    setSyncError('');
    try {
      await refreshAllFromBackend();
    } catch (err) {
      setSyncError(err?.message || 'Unable to refresh dashboard metrics.');
    } finally {
      setIsRefreshing(false);
    }
  };

  // ─── Dashboard Metrics ─────────────────────────────────

  const metrics = useMemo(() => {
    const totalRevenue = orders.reduce((sum, order) => {
      const status = (order.orderStatus || order.status || '').toLowerCase();
      return status !== 'cancelled' ? sum + Number(order.total || 0) : sum;
    }, 0);

    const pendingOrders = orders.filter((order) =>
      ['pending', 'placed'].includes((order.orderStatus || order.status || '').toLowerCase())
    ).length;

    const activeOffers = offers.filter((offer) => offer.status === 'active').length;

    return {
      totalProducts: products.length,
      totalCategories: categories.length,
      totalOrders: orders.length,
      totalCustomers: customers.length,
      totalRevenue,
      pendingOrders,
      lowStockProducts: lowStockAlerts.length,
      activeOffers,
    };
  }, [orders, products, categories, customers, offers, lowStockAlerts]);

  // ─── Sales Chart Data (MongoDB Orders) ──────────────────

  const salesChartData = useMemo(() => {
    const validOrders = orders.filter((order) => {
      const status = (order.orderStatus || order.status || '').toLowerCase();
      return status !== 'cancelled';
    });

    if (period === '12m') {
      const months = [];
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const bucketMap = new Map();

      for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setDate(1);
        d.setMonth(d.getMonth() - i);
        const key = toLocalMonthKey(d);
        const entry = {
          key,
          label: monthNames[d.getMonth()],
          fullLabel: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
          revenue: 0,
          orders: 0,
          paidOrders: 0,
        };
        bucketMap.set(key, entry);
        months.push(entry);
      }

      validOrders.forEach((order) => {
        const raw = order.date || order.createdAt;
        if (!raw) return;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return;
        const bucket = bucketMap.get(toLocalMonthKey(d));
        if (!bucket) return;
        bucket.revenue += Number(order.total || 0);
        bucket.orders += 1;
        if ((order.paymentStatus || '').toLowerCase() === 'paid') {
          bucket.paidOrders += 1;
        }
      });

      return months;
    }

    const numDays = period === '30d' ? 30 : 7;
    const days = [];
    const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const bucketMap = new Map();

    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = toLocalDateKey(d);
      const shortDate = `${d.getDate()} ${monthNames[d.getMonth()]}`;
      const entry = {
        key,
        label: numDays === 7 ? `${weekdayNames[d.getDay()]} ${d.getDate()}` : shortDate,
        fullLabel: `${weekdayNames[d.getDay()]}, ${shortDate} ${d.getFullYear()}`,
        revenue: 0,
        orders: 0,
        paidOrders: 0,
      };
      bucketMap.set(key, entry);
      days.push(entry);
    }

    validOrders.forEach((order) => {
      const raw = order.date || order.createdAt;
      if (!raw) return;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return;
      const bucket = bucketMap.get(toLocalDateKey(d));
      if (!bucket) return;
      bucket.revenue += Number(order.total || 0);
      bucket.orders += 1;
      if ((order.paymentStatus || '').toLowerCase() === 'paid') {
        bucket.paidOrders += 1;
      }
    });

    return days;
  }, [orders, period]);

  // ─── Sales Summary ─────────────────────────────────────

  const salesSummary = useMemo(() => {
    const periodRevenue = salesChartData.reduce((sum, item) => sum + item.revenue, 0);
    const periodOrders = salesChartData.reduce((sum, item) => sum + item.orders, 0);
    const periodPaidOrders = salesChartData.reduce((sum, item) => sum + item.paidOrders, 0);
    const avgOrderValue = periodOrders > 0 ? Math.round(periodRevenue / periodOrders) : 0;
    const paidRate = periodOrders > 0 ? Math.round((periodPaidOrders / periodOrders) * 100) : 0;
    const peakBucket = salesChartData.reduce(
      (best, curr) => (curr.revenue > best.revenue ? curr : best),
      { fullLabel: '—', revenue: 0 }
    );

    return {
      periodRevenue,
      periodOrders,
      avgOrderValue,
      paidRate,
      peakLabel: peakBucket.revenue > 0 ? peakBucket.fullLabel : '—',
      peakRevenue: peakBucket.revenue,
    };
  }, [salesChartData]);

  // ─── Recent Customer Registrations ──────────────────────

  const recentCustomers = useMemo(() => {
    return [...customers]
      .sort((a, b) => {
        const da = new Date(a.joinedAt || a.createdAt || 0).getTime();
        const db = new Date(b.joinedAt || b.createdAt || 0).getTime();
        return db - da;
      })
      .slice(0, 5);
  }, [customers]);

  // ─── Recent Activity ───────────────────────────────────

  const recentActivity = useMemo(() => {
    const activities = [];

    orders.slice(0, 5).forEach((order, index) => {
      activities.push({
        id: `order-${order._id || order.id || index}`,
        type: 'order',
        text: `Order ${order.orderNumber || order._id || order.id || ''} placed by ${order.customerName || 'Customer'}`,
        time: formatDate(order.date || order.createdAt),
        sortDate: new Date(order.date || order.createdAt || 0).getTime(),
      });
    });

    recentCustomers.slice(0, 4).forEach((customer, index) => {
      activities.push({
        id: `customer-${customer._id || customer.id || index}`,
        type: 'customer',
        text: `Customer registered: ${customer.name || 'Customer'}`,
        time: formatDate(customer.joinedAt || customer.createdAt),
        sortDate: new Date(customer.joinedAt || customer.createdAt || 0).getTime(),
      });
    });

    return activities.sort((a, b) => b.sortDate - a.sortDate).slice(0, 8);
  }, [orders, recentCustomers]);

  const activePeriodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || 'Last 7 Days';

  // ─── Render ────────────────────────────────────────────

  return (
    <div className="animate-fade-in">
      {/* Welcome Hero Header */}
      <section className="dashboard-hero" aria-label="Dashboard welcome header">
        <div className="dashboard-hero-content">
          <div className="dashboard-hero-eyebrow">
            <span className="dashboard-live-dot" aria-hidden="true" />
            <span>Live MongoDB Sync · killeon_bags</span>
          </div>
          <h1 className="dashboard-hero-title">Welcome back, {adminFirstName}</h1>
          <p className="dashboard-hero-subtitle">
            Monitor store revenue, order fulfillment, customer growth, and real-time inventory health.
          </p>
        </div>

        <div className="dashboard-hero-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            id="dashboard-refresh-btn"
          >
            <RefreshCw size={14} className={isRefreshing || isLoading ? 'spin-icon' : ''} />
            {isRefreshing ? 'Syncing...' : 'Refresh Data'}
          </button>

          <Link to="/products" className="btn btn-primary btn-sm">
            <Plus size={14} />
            Manage Products
          </Link>
        </div>
      </section>

      {/* Error State Banner */}
      {syncError && (
        <div className="dashboard-error-banner" role="alert">
          <AlertTriangle size={16} />
          <span>{syncError}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleRefresh}>
            Retry
          </button>
        </div>
      )}

      {/* Initial Loading State */}
      {isLoading && orders.length === 0 && products.length === 0 ? (
        <div className="stat-cards-grid" aria-busy="true" aria-label="Loading dashboard metrics">
          {STAT_CARDS.map((card) => (
            <div className="stat-card stat-card-skeleton" key={card.key}>
              <div className="skeleton-line skeleton-line-sm" />
              <div className="skeleton-line skeleton-line-lg" />
              <div className="skeleton-line skeleton-line-md" />
            </div>
          ))}
        </div>
      ) : (
        /* Clickable Stat Cards */
        <div className="stat-cards-grid">
          {STAT_CARDS.map((card) => {
            const Icon = card.icon;
            const raw = metrics[card.key] ?? 0;
            const value =
              card.format === 'currency' ? formatINR(raw) : raw.toLocaleString('en-IN');

            return (
              <Link
                to={card.to}
                className="stat-card stat-card-link"
                key={card.key}
                id={`stat-card-${card.key}`}
              >
                <div className="stat-card-header">
                  <span className="stat-card-label">{card.label}</span>
                  <div className={`stat-card-icon ${card.iconClass}`}>
                    <Icon size={17} />
                  </div>
                </div>

                <div className="stat-card-value">{value}</div>

                <div className="stat-card-meta stat-card-meta-link">
                  <span>{card.meta}</span>
                  <ArrowUpRight size={14} className="stat-card-arrow" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Main Dashboard Grid */}
      <div className="dashboard-grid">
        {/* Sales & Revenue Charts */}
        <div className="admin-card dashboard-card-wide">
          <div className="admin-card-header dashboard-chart-header">
            <div>
              <span className="admin-card-title">
                <TrendingUp
                  size={16}
                  style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }}
                />
                Sales &amp; Order Analytics — {activePeriodLabel}
              </span>
            </div>

            <div className="dashboard-chart-controls">
              <div className="dashboard-pill-group" role="group" aria-label="Chart metric view">
                <button
                  type="button"
                  className={`dashboard-pill-btn ${chartView === 'both' ? 'active' : ''}`}
                  onClick={() => setChartView('both')}
                >
                  Both
                </button>
                <button
                  type="button"
                  className={`dashboard-pill-btn ${chartView === 'revenue' ? 'active' : ''}`}
                  onClick={() => setChartView('revenue')}
                >
                  Revenue
                </button>
                <button
                  type="button"
                  className={`dashboard-pill-btn ${chartView === 'orders' ? 'active' : ''}`}
                  onClick={() => setChartView('orders')}
                >
                  Orders
                </button>
              </div>

              <div className="dashboard-pill-group" role="group" aria-label="Chart period selector">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`dashboard-pill-btn ${period === opt.id ? 'active' : ''}`}
                    onClick={() => setPeriod(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="admin-card-body">
            {salesSummary.periodOrders === 0 ? (
              <div className="dashboard-chart-empty">
                <BarChart3 size={28} style={{ color: 'var(--color-text-muted)', opacity: 0.6 }} />
                <div>
                  <strong>No orders recorded for {activePeriodLabel.toLowerCase()}</strong>
                  <p>Completed and active customer orders from MongoDB will appear here automatically.</p>
                </div>
              </div>
            ) : (
              <div className={`dashboard-charts-grid ${chartView === 'both' ? 'two-col' : 'one-col'}`}>
                {(chartView === 'both' || chartView === 'revenue') && (
                  <div className="dashboard-chart-panel">
                    <div className="dashboard-chart-panel-title">Revenue Trend</div>
                    <div style={{ width: '100%', height: 230 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={salesChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                          <defs>
                            <linearGradient id="killeonRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#8A4F28" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#8A4F28" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D7" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: '#7A6A5E' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={formatCompactINR}
                            tick={{ fontSize: 11, fill: '#7A6A5E' }}
                            axisLine={false}
                            tickLine={false}
                            width={54}
                          />
                          <Tooltip content={<SalesChartTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#5B321A"
                            strokeWidth={2.5}
                            fill="url(#killeonRevenueGrad)"
                            animationDuration={650}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {(chartView === 'both' || chartView === 'orders') && (
                  <div className="dashboard-chart-panel">
                    <div className="dashboard-chart-panel-title">Daily / Monthly Orders</div>
                    <div style={{ width: '100%', height: 230 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={salesChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E8E1D7" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: '#7A6A5E' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11, fill: '#7A6A5E' }}
                            axisLine={false}
                            tickLine={false}
                            width={34}
                          />
                          <Tooltip content={<SalesChartTooltip />} />
                          <Bar
                            dataKey="orders"
                            fill="#B4692B"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={36}
                            animationDuration={650}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sales Summary Strip */}
            <div className="chart-summary-row">
              <div className="chart-summary-item">
                <span className="chart-summary-label">{activePeriodLabel} Revenue</span>
                <span className="chart-summary-value">{formatINR(salesSummary.periodRevenue)}</span>
              </div>

              <div className="chart-summary-item">
                <span className="chart-summary-label">{activePeriodLabel} Orders</span>
                <span className="chart-summary-value">{salesSummary.periodOrders}</span>
              </div>

              <div className="chart-summary-item">
                <span className="chart-summary-label">Avg. Order Value</span>
                <span className="chart-summary-value">{formatINR(salesSummary.avgOrderValue)}</span>
              </div>

              <div className="chart-summary-item">
                <span className="chart-summary-label">Paid Order Rate</span>
                <span className="chart-summary-value">{salesSummary.paidRate}%</span>
              </div>

              <div className="chart-summary-item">
                <span className="chart-summary-label">Peak Sales Period</span>
                <span className="chart-summary-value" style={{ fontSize: '1rem' }}>
                  {salesSummary.peakLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="admin-card dashboard-card-wide">
          <div className="admin-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className="admin-card-title">
                <AlertTriangle
                  size={15}
                  style={{
                    display: 'inline',
                    marginRight: '6px',
                    verticalAlign: 'middle',
                    color: 'var(--color-warning)',
                  }}
                />
                Low Stock Alerts
              </span>

              {lowStockAlerts.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {lowStockSummary.outOfStockCount > 0 && (
                    <span className="status-badge status-error">
                      {lowStockSummary.outOfStockCount} Out of Stock
                    </span>
                  )}
                  {lowStockSummary.criticalStockCount > 0 && (
                    <span
                      className="status-badge"
                      style={{ backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' }}
                    >
                      {lowStockSummary.criticalStockCount} Critical (1 left)
                    </span>
                  )}
                  {lowStockSummary.lowStockCount > 0 && (
                    <span className="status-badge status-warning">
                      {lowStockSummary.lowStockCount} Low (2 left)
                    </span>
                  )}
                </div>
              )}
            </div>

            <Link to="/inventory?level=low-stock" className="btn btn-ghost btn-sm">
              View all
            </Link>
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table" aria-label="Low stock alerts" id="dashboard-low-stock-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Variant</th>
                  <th>SKU</th>
                  <th>Available Stock</th>
                  <th>Alert Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {lowStockAlerts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--color-text-muted)' }}
                    >
                      All active products have sufficient stock (3+ units).
                    </td>
                  </tr>
                ) : (
                  lowStockAlerts.map((alert) => {
                    const meta = getStockAlertMeta(alert.stock);
                    const AlertIcon =
                      alert.stock === 0 ? XCircle : alert.stock === 1 ? AlertOctagon : AlertTriangle;
                    const inventorySearch = encodeURIComponent(
                      alert.sku && alert.sku !== 'N/A' ? alert.sku : alert.productName
                    );
                    const productSearch = encodeURIComponent(alert.productName);

                    return (
                      <tr key={alert.alertKey || `${alert.productId}-${alert.variantId || alert.sku}`}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: '180px' }}>
                            {alert.productImage ? (
                              <img
                                src={alert.productImage}
                                alt={alert.productName}
                                className="dashboard-thumb"
                              />
                            ) : (
                              <div className="dashboard-thumb dashboard-thumb-fallback">
                                <Package size={16} />
                              </div>
                            )}
                            <div className="table-cell-bold" style={{ whiteSpace: 'normal' }}>
                              {alert.productName}
                            </div>
                          </div>
                        </td>

                        <td className="table-cell-muted">{alert.variantName || 'Default'}</td>
                        <td className="table-cell-muted">{alert.sku || 'N/A'}</td>
                        <td>
                          <span style={{ fontWeight: 'var(--font-weight-bold)', color: meta.color }}>
                            {alert.stock} {alert.stock === 1 ? 'unit' : 'units'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${meta.badgeClass}`}
                            style={
                              alert.stock === 1
                                ? { backgroundColor: meta.bgColor, color: meta.color, border: '1px solid #fed7aa' }
                                : undefined
                            }
                          >
                            <AlertIcon size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                            {meta.label}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                            <Link
                              to={`/products?search=${productSearch}`}
                              className="btn btn-ghost btn-sm"
                              title="View Product"
                            >
                              <ExternalLink size={13} style={{ marginRight: '4px' }} />
                              View
                            </Link>
                            <Link
                              to={`/inventory?search=${inventorySearch}`}
                              className="btn btn-secondary btn-sm"
                              title="Manage Stock"
                            >
                              Manage Stock
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Orders */}
        <div className="admin-card dashboard-card-wide">
          <div className="admin-card-header">
            <span className="admin-card-title">
              <ShoppingCart
                size={15}
                style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }}
              />
              Recent Orders
            </span>

            <Link to="/orders" className="btn btn-ghost btn-sm">
              View all
            </Link>
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table" aria-label="Recent orders">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--color-text-muted)' }}
                    >
                      No orders placed yet. Orders placed on the customer website will appear here.
                    </td>
                  </tr>
                ) : (
                  orders.slice(0, 6).map((order, index) => {
                    const itemCount = Array.isArray(order.items) ? order.items.length : 1;
                    const orderId = order._id || order.id || index;

                    return (
                      <tr key={orderId}>
                        <td>
                          <span className="table-cell-bold">{order.orderNumber || orderId}</span>
                        </td>
                        <td>
                          <div className="table-cell-bold">
                            {order.customerName || order.customer?.name || order.customer || 'Customer'}
                          </div>
                          <div className="table-cell-muted">{order.customerEmail || order.email || ''}</div>
                        </td>
                        <td className="table-cell-muted">{formatDate(order.date || order.createdAt)}</td>
                        <td>
                          {itemCount} item{itemCount !== 1 ? 's' : ''}
                        </td>
                        <td className="table-cell-bold">{formatINR(order.total || 0)}</td>
                        <td className="table-cell-muted">{order.paymentMethod || order.payment || 'N/A'}</td>
                        <td>
                          <StatusBadge status={order.orderStatus || order.status || 'pending'} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Customer Registrations */}
        <div className="admin-card">
          <div className="admin-card-header">
            <span className="admin-card-title">
              <UserPlus
                size={15}
                style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }}
              />
              Recent Customer Registrations
            </span>

            <Link to="/customers" className="btn btn-ghost btn-sm">
              View all
            </Link>
          </div>

          {recentCustomers.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              No customer registrations yet.
            </div>
          ) : (
            <ul className="activity-feed" aria-label="Recent customer registrations">
              {recentCustomers.map((customer, index) => {
                const name = customer.name || 'Customer';
                const initials = name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <li key={customer._id || customer.id || index} className="activity-item">
                    <div className="dashboard-customer-avatar" aria-hidden="true">
                      {initials}
                    </div>
                    <div className="activity-content" style={{ flex: 1, minWidth: 0 }}>
                      <span className="activity-text" style={{ fontWeight: 'var(--font-weight-semibold)' }}>
                        {name}
                      </span>
                      <span className="activity-time" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {customer.email || 'No email'} · Joined {formatDate(customer.joinedAt || customer.createdAt)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Recent Activity */}
        <div className="admin-card">
          <div className="admin-card-header">
            <span className="admin-card-title">
              <Activity
                size={15}
                style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }}
              />
              Recent Activity
            </span>

            <Link to="/orders" className="btn btn-ghost btn-sm">
              View all
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              No recent customer activity.
            </div>
          ) : (
            <ul className="activity-feed" aria-label="Recent activity">
              {recentActivity.map((item) => (
                <li key={item.id} className="activity-item">
                  <ActivityIcon type={item.type} />
                  <div className="activity-content">
                    <span className="activity-text">{item.text}</span>
                    <span className="activity-time">{item.time}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
