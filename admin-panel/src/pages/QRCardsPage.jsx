/**
 * QR Campaign Management Page — KILLEON BAGS Admin Panel
 *
 * Full CRUD for QR offer campaigns with:
 * - Campaign listing (live from MongoDB)
 * - Create/Edit form
 * - QR code preview and download
 * - Campaign analytics
 * - Status management
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  QrCode, Search, Plus, Edit2, Trash2, Eye, Download, BarChart2,
  Copy, CheckCircle2, AlertCircle, RotateCcw, Zap, ChevronDown,
  ChevronUp, Calendar, Tag, Users, TrendingUp, Package, Upload,
  X, ExternalLink, RefreshCw, ChevronLeft, ChevronRight,
  ToggleLeft, ToggleRight,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend,
} from 'recharts';
import adminApi, { getAdminToken } from '../services/api';
import { useAdmin } from '../context/AdminContext';
import { formatINR, formatDate } from '../utils/helpers';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function qrImageUrl(id) {
  const token = getAdminToken();
  return `${API_BASE}/offers/${id}/qr?auth=${encodeURIComponent(token || '')}`;
}

function formatDiscount(campaign) {
  if (!campaign) return '—';
  const type = (campaign.discountType || campaign.type || '').toUpperCase();
  const val = campaign.discountValue || campaign.value || 0;
  if (type === 'PERCENTAGE' || type === 'PERCENT') return `${val}% OFF`;
  if (type === 'FIXED' || type === 'FLAT') return `₹${val} OFF`;
  return 'Free Shipping';
}

function campaignStatusColor(status) {
  const s = (status || '').toUpperCase();
  if (s === 'ACTIVE') return 'var(--color-success)';
  if (s === 'SCHEDULED') return 'var(--color-info, #2196F3)';
  if (s === 'INACTIVE') return 'var(--color-text-muted)';
  return 'var(--color-error)';
}

const DISTRIBUTION_OPTIONS = [
  { value: 'UNIQUE', label: 'Unique Per Customer', desc: 'Each customer gets their own code (e.g. KILL8XJ3)' },
  { value: 'SHARED', label: 'Shared Coupon Code', desc: 'All customers get the same code (e.g. BOUTIQUE20)' },
];

const STATUS_OPTIONS = ['ACTIVE', 'SCHEDULED', 'INACTIVE'];

// ─── Default form state ────────────────────────────────────────────────────────

const EMPTY_FORM = {
  campaignName: '',
  title: '',
  description: '',
  bannerImage: '',
  discountType: 'PERCENTAGE',
  discountValue: '',
  minOrderValue: '',
  maxDiscount: '',
  totalCouponLimit: 100,
  perCustomerLimit: 1,
  couponDistributionType: 'UNIQUE',
  sharedCouponCode: '',
  startDate: new Date().toISOString().split('T')[0],
  expiryDate: '',
  status: 'ACTIVE',
  termsAndConditions: [''],
};

// ─── Component ─────────────────────────────────────────────────────────────────

export default function QRCardsPage() {
  const { addToast } = useAdmin();

  // ── Data state ──────────────────────────────────────────────────────────────
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const LIMIT = 10;

  // ── Filters ─────────────────────────────────────────────────────────────────
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const searchTimeout = useRef(null);

  // ── Modals ──────────────────────────────────────────────────────────────────
  const [view, setView] = useState('list'); // 'list' | 'analytics'
  const [analyticsCampaign, setAnalyticsCampaign] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [campaignRedemptions, setCampaignRedemptions] = useState([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [formError, setFormError] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [bannerPreview, setBannerPreview] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const fileInputRef = useRef(null);

  const [viewingCampaign, setViewingCampaign] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrLoading, setQrLoading] = useState(false);

  const [archiveConfirmId, setArchiveConfirmId] = useState(null);

  // ── Load campaigns ───────────────────────────────────────────────────────────
  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: LIMIT };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      const res = await adminApi.qrCampaigns.getAll(params);
      setCampaigns(res.campaigns || []);
      setTotalCount(res.total || 0);
    } catch (err) {
      addToast(err.message || 'Failed to load campaigns.', 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, addToast]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  // Debounce search
  const handleSearchChange = (val) => {
    setSearch(val);
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => setPage(1), 300);
  };

  // ── Form helpers ─────────────────────────────────────────────────────────────
  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setBannerPreview('');
    setFormError('');
    setIsFormOpen(true);
  };

  const openEdit = (campaign) => {
    setEditingId(campaign._id);
    setForm({
      campaignName: campaign.campaignName || campaign.title || '',
      title: campaign.title || '',
      description: campaign.description || '',
      bannerImage: campaign.bannerImage || '',
      discountType: campaign.discountType || 'PERCENTAGE',
      discountValue: campaign.discountValue || campaign.value || '',
      minOrderValue: campaign.minOrderValue || campaign.minOrder || '',
      maxDiscount: campaign.maxDiscount || '',
      totalCouponLimit: campaign.totalCouponLimit || campaign.usageLimit || 100,
      perCustomerLimit: campaign.perCustomerLimit || 1,
      couponDistributionType: campaign.couponDistributionType || 'UNIQUE',
      sharedCouponCode: campaign.sharedCouponCode || '',
      startDate: campaign.startDate ? new Date(campaign.startDate).toISOString().split('T')[0] : '',
      expiryDate: campaign.expiryDate ? new Date(campaign.expiryDate).toISOString().split('T')[0] : '',
      status: (campaign.campaignStatus || campaign.status || 'ACTIVE').toUpperCase(),
      termsAndConditions: campaign.termsAndConditions?.length ? campaign.termsAndConditions : [''],
    });
    setBannerPreview(campaign.bannerImage || '');
    setFormError('');
    setIsFormOpen(true);
  };

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const res = await adminApi.upload.single(file, 'killeon-bags/website-content');
      const url = res.url || res.image?.url || '';
      setForm((f) => ({ ...f, bannerImage: url }));
      setBannerPreview(url);
      addToast('Banner image uploaded.', 'success');
    } catch (err) {
      addToast(err.message || 'Banner upload failed.', 'error');
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const setTerm = (index, value) => {
    setForm((f) => {
      const terms = [...f.termsAndConditions];
      terms[index] = value;
      return { ...f, termsAndConditions: terms };
    });
  };

  const addTerm = () => setForm((f) => ({ ...f, termsAndConditions: [...f.termsAndConditions, ''] }));
  const removeTerm = (index) => setForm((f) => ({ ...f, termsAndConditions: f.termsAndConditions.filter((_, i) => i !== index) }));

  const validateForm = () => {
    if (!form.title.trim()) return 'Campaign title is required.';
    if (!form.discountValue || isNaN(Number(form.discountValue)) || Number(form.discountValue) <= 0) return 'Valid discount value is required.';
    if (!form.expiryDate) return 'Expiry date is required.';
    if (form.couponDistributionType === 'SHARED' && !form.sharedCouponCode.trim()) return 'Shared coupon code is required for SHARED distribution.';
    return null;
  };

  const handleSaveForm = async () => {
    const err = validateForm();
    if (err) { setFormError(err); return; }
    setFormSaving(true);
    setFormError('');
    try {
      const payload = {
        campaignName: form.campaignName || form.title,
        title: form.title.trim(),
        description: form.description,
        bannerImage: form.bannerImage,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderValue: form.minOrderValue ? Number(form.minOrderValue) : 0,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
        totalCouponLimit: Number(form.totalCouponLimit) || 100,
        perCustomerLimit: Number(form.perCustomerLimit) || 1,
        couponDistributionType: form.couponDistributionType,
        sharedCouponCode: form.couponDistributionType === 'SHARED' ? form.sharedCouponCode.toUpperCase().trim() : undefined,
        startDate: form.startDate || undefined,
        expiryDate: form.expiryDate,
        status: form.status,
        termsAndConditions: form.termsAndConditions.filter((t) => t.trim()),
      };
      if (editingId) {
        await adminApi.qrCampaigns.update(editingId, payload);
        addToast('Campaign updated successfully.', 'success');
      } else {
        const res = await adminApi.qrCampaigns.create(payload);
        addToast(`Campaign "${res.campaign?.title}" created with QR code!`, 'success');
        // Show QR immediately after creation
        if (res.campaign?._id) {
          setTimeout(() => openQRView(res.campaign), 400);
        }
      }
      setIsFormOpen(false);
      loadCampaigns();
    } catch (err) {
      setFormError(err.message || 'Failed to save campaign.');
    } finally {
      setFormSaving(false);
    }
  };

  // ── QR view ──────────────────────────────────────────────────────────────────
  const openQRView = async (campaign) => {
    setViewingCampaign(campaign);
    setQrDataUrl('');
    setQrLoading(true);
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_BASE}/offers/${campaign._id}/qr`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        setQrDataUrl(url);
      }
    } catch {}
    setQrLoading(false);
  };

  const handleDownloadQR = async (campaign) => {
    try {
      const token = getAdminToken();
      const res = await fetch(`${API_BASE}/offers/${campaign._id}/download-qr`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `killeon-qr-${(campaign.campaignName || campaign.title || 'campaign').replace(/\s+/g, '-').toLowerCase()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast('QR code downloaded!', 'success');
    } catch (err) {
      addToast(err.message || 'QR download failed.', 'error');
    }
  };

  const handleCopyUrl = (campaign) => {
    const clientUrl = import.meta.env.VITE_CLIENT_URL || 'http://localhost:5173';
    navigator.clipboard?.writeText(`${clientUrl}/offer/claim/[QR-TOKEN]`);
    addToast('QR claim URL format copied to clipboard.', 'info');
  };

  // ── Status change ────────────────────────────────────────────────────────────
  const handleSetStatus = async (campaign, status) => {
    try {
      await adminApi.qrCampaigns.setStatus(campaign._id, status);
      addToast(`Campaign status set to ${status}.`, 'success');
      loadCampaigns();
    } catch (err) {
      addToast(err.message || 'Failed to change status.', 'error');
    }
  };

  // ── Archive ──────────────────────────────────────────────────────────────────
  const handleArchive = async () => {
    if (!archiveConfirmId) return;
    try {
      await adminApi.qrCampaigns.delete(archiveConfirmId);
      addToast('Campaign archived.', 'success');
      setArchiveConfirmId(null);
      loadCampaigns();
    } catch (err) {
      addToast(err.message || 'Failed to archive.', 'error');
    }
  };

  // ── Analytics view ────────────────────────────────────────────────────────────
  const openAnalytics = async (campaign) => {
    setAnalyticsCampaign(campaign);
    setView('analytics');
    setAnalyticsLoading(true);
    setAnalytics(null);
    setCampaignRedemptions([]);
    try {
      const [res, redRes] = await Promise.all([
        adminApi.qrCampaigns.getAnalytics(campaign._id),
        adminApi.qrCampaigns.getRedemptions(campaign._id).catch(() => ({ redemptions: [] })),
      ]);
      setAnalytics(res.analytics || null);
      setCampaignRedemptions(redRes.redemptions || []);
    } catch (err) {
      addToast(err.message || 'Failed to load analytics.', 'error');
    } finally {
      setAnalyticsLoading(false);
    }
  };

  // ─── RENDER: Analytics View ───────────────────────────────────────────────────
  if (view === 'analytics' && analyticsCampaign) {
    const a = analytics;
    const chartData = a ? [
      { name: 'Scans', value: a.totalQrScans },
      { name: 'Views', value: a.totalOfferViews },
      { name: 'Claims', value: a.couponsClaimed },
      { name: 'Applied', value: a.couponsApplied },
      { name: 'Redeemed', value: a.couponsRedeemed },
    ] : [];

    return (
      <div className="management-page">
        <div className="page-header">
          <div>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setView('list')}
              style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <ChevronLeft size={16} /> Back to Campaigns
            </button>
            <h1 className="page-title">Campaign Analytics</h1>
            <p className="page-subtitle">{analyticsCampaign.title}</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => openAnalytics(analyticsCampaign)}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {analyticsLoading ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-text-muted)' }}>
            <RotateCcw size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
            <p>Loading analytics…</p>
          </div>
        ) : a ? (
          <>
            {/* KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              {[
                { label: 'QR Scans', value: a.totalQrScans, icon: QrCode, color: 'var(--color-info, #2196F3)' },
                { label: 'Offer Views', value: a.totalOfferViews, icon: Eye, color: 'var(--color-warm-accent)' },
                { label: 'Claims', value: a.couponsClaimed, icon: Tag, color: 'var(--color-success)' },
                { label: 'Applied', value: a.couponsApplied, icon: CheckCircle2, color: 'var(--color-warning, #FF9800)' },
                { label: 'Redeemed', value: a.couponsRedeemed, icon: TrendingUp, color: 'var(--color-primary-chocolate)' },
                { label: 'Remaining', value: a.remainingCoupons, icon: Package, color: 'var(--color-text-secondary)' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="admin-card" style={{ textAlign: 'center', padding: '1.25rem' }}>
                  <Icon size={22} color={color} style={{ marginBottom: '0.5rem' }} />
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color }}>{value ?? '—'}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>{label}</div>
                </div>
              ))}
            </div>

            {/* Conversion rate card */}
            <div className="admin-card" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.25rem 1.5rem' }}>
              <TrendingUp size={28} color="var(--color-warm-accent)" />
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Conversion Rate (Scan → Redemption)</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary-chocolate)' }}>{a.conversionRate}</div>
              </div>
              <div style={{ marginLeft: 'auto', textAlign: 'right', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                <div>Issued: <strong>{a.issuedCount}</strong> / {a.totalLimit}</div>
                <div>Remaining: <strong>{a.remainingCoupons}</strong></div>
              </div>
            </div>

            {/* Bar chart */}
            <div className="admin-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1.25rem' }}>
                Campaign Funnel Performance
              </h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData} margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ background: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: '6px', fontSize: '13px' }}
                  />
                  <Bar dataKey="value" fill="var(--color-primary-chocolate)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Campaign dates */}
            <div className="admin-card" style={{ padding: '1.25rem', display: 'flex', gap: '2rem', flexWrap: 'wrap', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
              <div>
                <span style={{ color: 'var(--color-text-muted)', marginRight: '6px' }}>Start:</span>
                <strong>{a.startDate ? formatDate(a.startDate) : '—'}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', marginRight: '6px' }}>Expires:</span>
                <strong>{a.expiryDate ? formatDate(a.expiryDate) : '—'}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--color-text-muted)', marginRight: '6px' }}>Status:</span>
                <strong style={{ color: campaignStatusColor(a.campaignStatus) }}>{a.campaignStatus}</strong>
              </div>
            </div>

            {/* Customer Redemption History */}
            <div className="admin-card" style={{ padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '1rem' }}>
                Customer Redemption History ({campaignRedemptions.length})
              </h3>
              {campaignRedemptions.length === 0 ? (
                <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>No coupons from this QR campaign have been redeemed yet.</p>
              ) : (
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Coupon Code</th>
                        <th>Order #</th>
                        <th>Redeemed At</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {campaignRedemptions.map((r) => (
                        <tr key={r._id}>
                          <td>
                            <div className="table-cell-bold">{r.customerId?.name || 'Guest Customer'}</div>
                            <div className="table-cell-muted">{r.customerId?.email || r.guestSessionId || '—'}</div>
                          </td>
                          <td><code>{r.couponCode}</code></td>
                          <td><code>{r.orderId || '—'}</code></td>
                          <td>{r.redeemedAt ? formatDate(r.redeemedAt) : '—'}</td>
                          <td><StatusBadge status="completed" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="admin-card" style={{ textAlign: 'center', padding: '3rem' }}>
            <BarChart2 size={36} style={{ color: 'var(--color-text-muted)', marginBottom: '0.75rem' }} />
            <p>No analytics data available yet.</p>
          </div>
        )}
      </div>
    );
  }

  // ─── RENDER: Campaign List ─────────────────────────────────────────────────────
  const totalPages = Math.ceil(totalCount / LIMIT);

  return (
    <div className="management-page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">QR Campaign Management</h1>
          <p className="page-subtitle">
            Create dynamic QR offer campaigns. Each campaign gets a persistent, cryptographically secure QR code linked to MongoDB.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> Create QR Campaign
        </button>
      </div>

      {/* Toolbar */}
      <div className="management-toolbar">
        <div className="management-filters">
          <div className="search-bar-wrapper" style={{ minWidth: 240 }}>
            <Search size={15} className="search-bar-icon" />
            <input
              type="text"
              className="search-bar-input"
              placeholder="Search campaign name…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
            />
          </div>
          <select className="filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="EXPIRED">Expired</option>
          </select>
          <button className="btn btn-ghost btn-sm btn-icon" onClick={loadCampaigns} title="Refresh">
            <RefreshCw size={15} />
          </button>
        </div>
        <div className="table-cell-muted">
          {totalCount} campaign{totalCount !== 1 ? 's' : ''}
        </div>
      </div>

      {/* Campaign Table */}
      <div className="admin-card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-text-muted)' }}>
            <RotateCcw size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
            <p>Loading campaigns…</p>
          </div>
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={QrCode}
            title="No QR campaigns yet"
            description="Create your first dynamic QR offer campaign to distribute coupons via physical or digital QR codes."
            action={
              <button className="btn btn-primary btn-sm" onClick={openCreate}>
                <Plus size={14} /> Create First Campaign
              </button>
            }
          />
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Campaign</th>
                  <th>Discount</th>
                  <th>Distribution</th>
                  <th>Issued / Limit</th>
                  <th>Redeemed</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((c) => {
                  const issued = c.issuedCount || c.claimsCount || 0;
                  const limit = c.totalCouponLimit || c.usageLimit || 0;
                  const usedPct = limit > 0 ? Math.round((issued / limit) * 100) : 0;
                  const campStatus = (c.campaignStatus || c.status || '').toUpperCase();
                  const isActive = campStatus === 'ACTIVE';

                  return (
                    <tr key={c._id}>
                      <td>
                        <div>
                          <span className="table-cell-bold">{c.title}</span>
                          {c.campaignName && c.campaignName !== c.title && (
                            <div className="table-cell-muted">{c.campaignName}</div>
                          )}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, color: 'var(--color-warm-accent)', fontSize: '0.875rem' }}>
                          {formatDiscount(c)}
                        </span>
                        {c.minOrderValue > 0 && (
                          <div className="table-cell-muted">Min {formatINR(c.minOrderValue)}</div>
                        )}
                      </td>
                      <td>
                        <span style={{ fontSize: '0.8125rem' }}>
                          {c.couponDistributionType === 'SHARED' ? (
                            <>Shared: <code style={{ background: 'var(--color-cream-surface)', padding: '1px 5px', borderRadius: '3px', fontWeight: 700 }}>{c.sharedCouponCode}</code></>
                          ) : 'Unique per customer'}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.8125rem' }}>
                          <strong>{issued}</strong> / {limit}
                        </div>
                        <div style={{ width: '70px', height: '4px', backgroundColor: 'var(--color-border)', borderRadius: '2px', marginTop: '4px' }}>
                          <div style={{ width: `${Math.min(100, usedPct)}%`, height: '100%', backgroundColor: usedPct >= 90 ? 'var(--color-error)' : 'var(--color-warm-accent)', borderRadius: '2px' }} />
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-primary-chocolate)' }}>
                          {c.redeemedCount || 0}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.8125rem' }}>
                          {c.expiryDate ? formatDate(c.expiryDate) : '—'}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: campaignStatusColor(campStatus),
                            backgroundColor: `${campaignStatusColor(campStatus)}18`,
                            padding: '3px 10px',
                            borderRadius: '100px',
                          }}
                        >
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: campaignStatusColor(campStatus) }} />
                          {campStatus}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: '4px' }}>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openQRView(c)} title="View QR">
                            <QrCode size={15} />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openAnalytics(c)} title="Analytics">
                            <BarChart2 size={15} />
                          </button>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(c)} title="Edit">
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => handleSetStatus(c, isActive ? 'INACTIVE' : 'ACTIVE')}
                            title={isActive ? 'Deactivate' : 'Activate'}
                            style={{ color: isActive ? 'var(--color-error)' : 'var(--color-success)' }}
                          >
                            {isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setArchiveConfirmId(c._id)}
                            title="Archive"
                            style={{ color: 'var(--color-error)' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              Page {page} of {totalPages}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* ── Create / Edit Campaign Modal ── */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingId ? 'Edit QR Campaign' : 'Create New QR Campaign'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsFormOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSaveForm} disabled={formSaving}>
              {formSaving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Campaign & Generate QR'}
            </button>
          </>
        }
      >
        <div style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
          {formError && (
            <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
              <AlertCircle size={16} /> {formError}
            </div>
          )}

          {/* Basic Info */}
          <div className="form-section">
            <h4 className="form-section-title">Campaign Details</h4>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Campaign Name</label>
                <input type="text" className="form-input" placeholder="Summer Briefcase Fest" value={form.campaignName} onChange={(e) => setForm((f) => ({ ...f, campaignName: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label form-label-required">Offer Title</label>
                <input type="text" className="form-input" placeholder="Summer Executive Sale" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" rows={2} placeholder="Save 20% on executive briefcases…" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>

            {/* Banner Image */}
            <div className="form-group">
              <label className="form-label">Banner Image</label>
              {bannerPreview ? (
                <div className="image-preview-wrapper" style={{ marginBottom: '8px' }}>
                  <img src={bannerPreview} alt="Banner preview" className="image-preview-img" style={{ width: '240px', height: '100px' }} />
                  <button type="button" className="image-preview-remove" onClick={() => { setBannerPreview(''); setForm((f) => ({ ...f, bannerImage: '' })); }}>×</button>
                </div>
              ) : (
                <label className="image-upload-box" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', padding: '0.75rem' }}>
                  <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleBannerUpload} disabled={uploadingBanner} />
                  <Upload size={16} color="var(--color-warm-accent)" />
                  <span style={{ fontSize: '0.8125rem' }}>{uploadingBanner ? 'Uploading…' : 'Upload banner image (PNG, JPG, WebP)'}</span>
                </label>
              )}
            </div>
          </div>

          {/* Discount */}
          <div className="form-section">
            <h4 className="form-section-title">Discount Configuration</h4>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Discount Type</label>
                <select className="form-select" value={form.discountType} onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))}>
                  <option value="PERCENTAGE">Percentage Off (%)</option>
                  <option value="FIXED">Fixed Amount Off (₹)</option>
                  <option value="FREE_SHIPPING">Free Shipping</option>
                </select>
              </div>
              {form.discountType !== 'FREE_SHIPPING' && (
                <div className="form-group">
                  <label className="form-label form-label-required">
                    {form.discountType === 'PERCENTAGE' ? 'Percentage (%)' : 'Amount (₹)'}
                  </label>
                  <input type="number" min="1" className="form-input" value={form.discountValue} onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))} placeholder={form.discountType === 'PERCENTAGE' ? '20' : '500'} />
                </div>
              )}
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Minimum Order Value (₹)</label>
                <input type="number" min="0" className="form-input" value={form.minOrderValue} onChange={(e) => setForm((f) => ({ ...f, minOrderValue: e.target.value }))} placeholder="0 = no minimum" />
              </div>
              {form.discountType === 'PERCENTAGE' && (
                <div className="form-group">
                  <label className="form-label">Maximum Discount Cap (₹)</label>
                  <input type="number" min="0" className="form-input" value={form.maxDiscount} onChange={(e) => setForm((f) => ({ ...f, maxDiscount: e.target.value }))} placeholder="Leave blank = no cap" />
                </div>
              )}
            </div>
          </div>

          {/* Distribution */}
          <div className="form-section">
            <h4 className="form-section-title">Coupon Distribution</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '1rem' }}>
              {DISTRIBUTION_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px',
                    border: `2px solid ${form.couponDistributionType === opt.value ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                    borderRadius: 'var(--radius-sm)',
                    cursor: 'pointer',
                    backgroundColor: form.couponDistributionType === opt.value ? 'var(--color-cream-surface)' : 'var(--color-white)',
                  }}
                >
                  <input type="radio" name="distributionType" value={opt.value} checked={form.couponDistributionType === opt.value} onChange={() => setForm((f) => ({ ...f, couponDistributionType: opt.value }))} style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{opt.label}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{opt.desc}</div>
                  </div>
                </label>
              ))}
            </div>
            {form.couponDistributionType === 'SHARED' && (
              <div className="form-group">
                <label className="form-label form-label-required">Shared Coupon Code</label>
                <input type="text" className="form-input" placeholder="BOUTIQUE20" value={form.sharedCouponCode} onChange={(e) => setForm((f) => ({ ...f, sharedCouponCode: e.target.value.toUpperCase() }))} style={{ textTransform: 'uppercase', fontWeight: 700 }} />
                <span className="form-helper">All customers who scan the QR will receive this code.</span>
              </div>
            )}
          </div>

          {/* Limits & Dates */}
          <div className="form-section">
            <h4 className="form-section-title">Limits & Validity</h4>
            <div className="form-grid-3">
              <div className="form-group">
                <label className="form-label">Total Coupon Limit</label>
                <input type="number" min="1" className="form-input" value={form.totalCouponLimit} onChange={(e) => setForm((f) => ({ ...f, totalCouponLimit: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Per-Customer Limit</label>
                <input type="number" min="1" className="form-input" value={form.perCustomerLimit} onChange={(e) => setForm((f) => ({ ...f, perCustomerLimit: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Start Date</label>
                <input type="date" className="form-input" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label form-label-required">Expiry Date</label>
                <input type="date" className="form-input" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} />
              </div>
            </div>
          </div>

          {/* Terms */}
          <div className="form-section">
            <h4 className="form-section-title">Terms & Conditions</h4>
            {form.termsAndConditions.map((term, i) => (
              <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                <input
                  type="text"
                  className="form-input"
                  value={term}
                  onChange={(e) => setTerm(i, e.target.value)}
                  placeholder={`Term ${i + 1}`}
                />
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => removeTerm(i)} style={{ color: 'var(--color-error)', flexShrink: 0 }}>
                  <X size={15} />
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" onClick={addTerm} style={{ marginTop: '4px' }}>
              <Plus size={13} /> Add Term
            </button>
          </div>
        </div>
      </Modal>

      {/* ── QR View Modal ── */}
      <Modal
        isOpen={!!viewingCampaign}
        onClose={() => { setViewingCampaign(null); setQrDataUrl(''); }}
        title={viewingCampaign?.title ? `QR Code — ${viewingCampaign.title}` : 'QR Code'}
        size="sm"
        footer={
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setViewingCampaign(null)}>Close</button>
            {viewingCampaign && (
              <>
                <button className="btn btn-secondary btn-sm" onClick={() => handleCopyUrl(viewingCampaign)}>
                  <Copy size={13} /> Copy URL
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => handleDownloadQR(viewingCampaign)}>
                  <Download size={13} /> Download PNG
                </button>
              </>
            )}
          </div>
        }
      >
        {viewingCampaign && (
          <div style={{ textAlign: 'center' }}>
            {/* Offer Card Preview */}
            <div style={{
              background: 'linear-gradient(135deg, var(--color-primary-chocolate) 0%, #2A170B 100%)',
              color: '#fff',
              borderRadius: 'var(--radius-lg)',
              padding: '1.5rem',
              marginBottom: '1.25rem',
              textAlign: 'left',
              position: 'relative',
              overflow: 'hidden',
            }}>
              <div style={{ fontSize: '0.6875rem', letterSpacing: '0.15em', textTransform: 'uppercase', fontWeight: 700, color: 'rgba(255,255,255,0.65)', marginBottom: '4px' }}>
                KILLEON BAGS • PRIVILEGE PASS
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#DDB892', lineHeight: 1 }}>
                {formatDiscount(viewingCampaign)}
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '4px' }}>{viewingCampaign.title}</div>
              {viewingCampaign.minOrderValue > 0 && (
                <div style={{ fontSize: '0.75rem', marginTop: '4px', color: 'rgba(255,255,255,0.75)' }}>
                  Min. Order: {formatINR(viewingCampaign.minOrderValue)}
                </div>
              )}
              {viewingCampaign.expiryDate && (
                <div style={{ fontSize: '0.75rem', marginTop: '2px', color: 'rgba(255,255,255,0.65)' }}>
                  Valid until: {formatDate(viewingCampaign.expiryDate)}
                </div>
              )}

              {/* QR Block */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                {qrLoading ? (
                  <div style={{ width: '100px', height: '100px', backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <RotateCcw size={22} style={{ color: '#fff', animation: 'spin 1s linear infinite' }} />
                  </div>
                ) : qrDataUrl ? (
                  <div style={{ backgroundColor: '#fff', padding: '8px', borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>
                    <img src={qrDataUrl} alt="QR Code" style={{ width: '100px', height: '100px', display: 'block' }} />
                  </div>
                ) : (
                  <div style={{ width: '100px', height: '100px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <QrCode size={40} color="rgba(255,255,255,0.4)" />
                  </div>
                )}
              </div>
            </div>

            <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginBottom: '0.5rem' }}>
              The QR code is permanently linked to this campaign. Download and print it for in-store use. Deactivating the campaign does not change the QR — just reactivate to resume.
            </p>

            {viewingCampaign.couponDistributionType === 'SHARED' && (
              <div style={{ backgroundColor: 'var(--color-cream-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', fontSize: '0.875rem' }}>
                <strong>Shared Code:</strong>{' '}
                <code style={{ fontWeight: 700, color: 'var(--color-warm-accent)' }}>{viewingCampaign.sharedCouponCode}</code>
              </div>
            )}
            {viewingCampaign.couponDistributionType === 'UNIQUE' && (
              <div style={{ backgroundColor: 'var(--color-cream-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: '0.75rem', fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                Each customer gets a unique code when they scan this QR (e.g. KILL8XJ3). No codes are pre-generated.
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Archive Confirm */}
      <ConfirmDialog
        isOpen={!!archiveConfirmId}
        title="Archive Campaign?"
        description="The campaign will be deactivated. Analytics data is preserved. Printed QR codes will show the campaign as inactive."
        confirmLabel="Archive Campaign"
        cancelLabel="Cancel"
        onConfirm={handleArchive}
        onCancel={() => setArchiveConfirmId(null)}
      />
    </div>
  );
}
