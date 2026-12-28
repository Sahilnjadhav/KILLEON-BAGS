/**
 * OffersPage â€” KILLEON BAGS Admin Panel
 *
 * Tab 1 â€“ Coupon CRUD (percentage, fixed, free_shipping)
 * Tab 2 â€“ Campaign Groups: group coupons into named campaigns with
 *          optional "one coupon per customer" cross-coupon restriction.
 *
 * All data is from MongoDB. No static data.
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  TicketPercent, Search, Plus, Edit2, Trash2, Eye, Tag,
  AlertCircle, Copy, RefreshCw, ToggleLeft, ToggleRight,
  ChevronLeft, ChevronRight, Users, Shield, Layers,
  CheckCircle2, XCircle, Lock, Unlock,
} from 'lucide-react';
import adminApi from '../services/api';
import { useAdmin } from '../context/AdminContext';
import { useData } from '../context/DataContext';
import { formatINR, formatDate } from '../utils/helpers';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

function discountLabel(coupon) {
  const type = coupon.type || 'percentage';
  const val = coupon.discountValue || coupon.value || 0;
  if (type === 'percentage' || type === 'percent') return `${val}% OFF`;
  if (type === 'fixed' || type === 'flat') return `â‚¹${val} OFF`;
  return 'Free Shipping';
}

const TYPE_OPTIONS = [
  { value: 'percentage', label: 'Percentage Off (%)' },
  { value: 'fixed', label: 'Fixed Amount Off (â‚¹)' },
  { value: 'free_shipping', label: 'Free Shipping' },
];

const EMPTY_COUPON_FORM = {
  code: '',
  description: '',
  type: 'percentage',
  discountValue: '',
  minOrderValue: '',
  maxDiscountAmount: '',
  startDate: new Date().toISOString().split('T')[0],
  expiryDate: '',
  usageLimit: 1000,
  perCustomerLimit: 1,
  eligibleCategoryIds: [],
  status: 'active',
};

const EMPTY_CAMPAIGN_FORM = {
  name: '',
  description: '',
  couponIds: [],
  restrictOnePerCustomer: true,
  status: 'active',
};

export default function OffersPage() {
  const { addToast } = useAdmin();
  const { categories } = useData();

  // â”€â”€ Active tab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [activeTab, setActiveTab] = useState('coupons'); // 'coupons' | 'campaigns'

  // â”€â”€ Coupon state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const LIMIT = 20;

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_COUPON_FORM });
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [viewingCoupon, setViewingCoupon] = useState(null);
  const [redemptionData, setRedemptionData] = useState(null);
  const [redemptionLoading, setRedemptionLoading] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  const openViewCoupon = async (coupon) => {
    setViewingCoupon(coupon);
    setRedemptionData(null);
    setRedemptionLoading(true);
    try {
      const res = await adminApi.coupons.getRedemptions(coupon._id || coupon.id || coupon.code);
      setRedemptionData(res);
    } catch {
      setRedemptionData(null);
    } finally {
      setRedemptionLoading(false);
    }
  };

  // â”€â”€ Campaign state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [campaigns, setCampaigns] = useState([]);
  const [campaignsLoading, setCampaignsLoading] = useState(false);
  const [isCampaignFormOpen, setIsCampaignFormOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [campaignForm, setCampaignForm] = useState({ ...EMPTY_CAMPAIGN_FORM });
  const [campaignFormError, setCampaignFormError] = useState('');
  const [isSavingCampaign, setIsSavingCampaign] = useState(false);
  const [deleteCampaignId, setDeleteCampaignId] = useState(null);
  const [allCouponsUnpaged, setAllCouponsUnpaged] = useState([]);

  // â”€â”€ Load coupons â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;
      const res = await adminApi.coupons.getAll(params);
      let list = res.coupons || [];
      if (typeFilter !== 'all') {
        list = list.filter((c) =>
          c.type === typeFilter ||
          (typeFilter === 'percentage' && c.type === 'percent') ||
          (typeFilter === 'fixed' && c.type === 'flat')
        );
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter((c) => c.code?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q));
      }
      setTotalCount(list.length);
      setCoupons(list.slice((page - 1) * LIMIT, page * LIMIT));
      if (!search.trim() && typeFilter === 'all' && statusFilter === 'all') {
        setAllCouponsUnpaged(list);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load coupons.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search, page, addToast]);

  useEffect(() => { loadCoupons(); }, [loadCoupons]);

  // â”€â”€ Load campaigns â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const loadCampaigns = useCallback(async () => {
    setCampaignsLoading(true);
    try {
      const res = await adminApi.coupons.campaigns.getAll();
      setCampaigns(res.campaigns || []);
    } catch (err) {
      addToast(err.message || 'Failed to load campaigns.', 'error');
    } finally {
      setCampaignsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    if (activeTab === 'campaigns') loadCampaigns();
  }, [activeTab, loadCampaigns]);

  // â”€â”€ Coupon form helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openCreate = () => { setEditingCoupon(null); setForm({ ...EMPTY_COUPON_FORM }); setFormError(''); setIsFormOpen(true); };

  const openEdit = (coupon) => {
    setEditingCoupon(coupon);
    setForm({
      code: coupon.code || '',
      description: coupon.description || '',
      type: coupon.type || 'percentage',
      discountValue: coupon.discountValue || coupon.value || '',
      minOrderValue: coupon.minOrderValue || coupon.minOrder || '',
      maxDiscountAmount: coupon.maxDiscountAmount || '',
      startDate: coupon.startDate ? new Date(coupon.startDate).toISOString().split('T')[0] : '',
      expiryDate: coupon.expiryDate ? new Date(coupon.expiryDate).toISOString().split('T')[0] : '',
      usageLimit: coupon.usageLimit || 1000,
      perCustomerLimit: coupon.perCustomerLimit || 1,
      eligibleCategoryIds: coupon.eligibleCategoryIds || [],
      status: coupon.status || 'active',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.code.trim()) { setFormError('Coupon code is required.'); return; }
    if (form.type !== 'free_shipping' && (!form.discountValue || Number(form.discountValue) <= 0)) { setFormError('Discount value is required.'); return; }
    if (!form.expiryDate) { setFormError('Expiry date is required.'); return; }
    if (isSaving) return;
    setIsSaving(true); setFormError('');
    const payload = {
      code: form.code.trim().toUpperCase(),
      description: form.description,
      type: form.type,
      discountValue: form.type === 'free_shipping' ? 0 : Number(form.discountValue),
      value: form.type === 'free_shipping' ? 0 : Number(form.discountValue),
      minOrderValue: form.minOrderValue ? Number(form.minOrderValue) : 0,
      minOrder: form.minOrderValue ? Number(form.minOrderValue) : 0,
      maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
      startDate: form.startDate || undefined,
      expiryDate: form.expiryDate,
      usageLimit: Number(form.usageLimit) || 1000,
      perCustomerLimit: Number(form.perCustomerLimit) || 1,
      eligibleCategoryIds: form.eligibleCategoryIds,
      status: form.status,
      active: form.status === 'active',
    };
    try {
      if (editingCoupon) {
        await adminApi.coupons.update(editingCoupon._id || editingCoupon.id, payload);
        addToast(`Coupon '${payload.code}' updated.`, 'success');
      } else {
        await adminApi.coupons.create(payload);
        addToast(`Coupon '${payload.code}' created.`, 'success');
      }
      setIsFormOpen(false); loadCoupons();
    } catch (err) {
      setFormError(err.message || 'Failed to save coupon.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (coupon) => {
    const newStatus = coupon.status === 'active' ? 'inactive' : 'active';
    try {
      await adminApi.coupons.update(coupon._id || coupon.id, { status: newStatus, active: newStatus === 'active' });
      addToast(`Coupon '${coupon.code}' ${newStatus === 'active' ? 'activated' : 'deactivated'}.`, 'success');
      loadCoupons();
    } catch (err) { addToast(err.message || 'Failed to update status.', 'error'); }
  };

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      await adminApi.coupons.delete(deleteConfirmId);
      addToast('Coupon deleted.', 'success');
      setDeleteConfirmId(null); loadCoupons();
    } catch (err) { addToast(err.message || 'Failed to delete coupon.', 'error'); }
  };

  const handleCopyCode = (code) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    addToast(`Code "${code}" copied.`, 'info');
  };

  const toggleCategory = (catId) => {
    setForm((f) => ({
      ...f,
      eligibleCategoryIds: f.eligibleCategoryIds.includes(catId)
        ? f.eligibleCategoryIds.filter((id) => id !== catId)
        : [...f.eligibleCategoryIds, catId],
    }));
  };

  // â”€â”€ Campaign form helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openCreateCampaign = () => {
    setEditingCampaign(null);
    setCampaignForm({ ...EMPTY_CAMPAIGN_FORM });
    setCampaignFormError('');
    setIsCampaignFormOpen(true);
  };

  const openEditCampaign = (campaign) => {
    setEditingCampaign(campaign);
    setCampaignForm({
      name: campaign.name || '',
      description: campaign.description || '',
      couponIds: campaign.couponIds?.map((c) => c._id || c) || [],
      restrictOnePerCustomer: campaign.restrictOnePerCustomer !== false,
      status: campaign.status || 'active',
    });
    setCampaignFormError('');
    setIsCampaignFormOpen(true);
  };

  const handleSaveCampaign = async () => {
    if (!campaignForm.name.trim()) { setCampaignFormError('Campaign name is required.'); return; }
    if (isSavingCampaign) return;
    setIsSavingCampaign(true); setCampaignFormError('');
    try {
      if (editingCampaign) {
        await adminApi.coupons.campaigns.update(editingCampaign._id, campaignForm);
        addToast(`Campaign '${campaignForm.name}' updated.`, 'success');
      } else {
        await adminApi.coupons.campaigns.create(campaignForm);
        addToast(`Campaign '${campaignForm.name}' created.`, 'success');
      }
      setIsCampaignFormOpen(false); loadCampaigns();
    } catch (err) {
      setCampaignFormError(err.message || 'Failed to save campaign.');
    } finally {
      setIsSavingCampaign(false);
    }
  };

  const handleDeleteCampaign = async () => {
    if (!deleteCampaignId) return;
    try {
      await adminApi.coupons.campaigns.delete(deleteCampaignId);
      addToast('Campaign deleted.', 'success');
      setDeleteCampaignId(null); loadCampaigns();
    } catch (err) { addToast(err.message || 'Failed to delete campaign.', 'error'); }
  };

  const toggleCampaignCoupon = (couponId) => {
    setCampaignForm((f) => ({
      ...f,
      couponIds: f.couponIds.includes(couponId)
        ? f.couponIds.filter((id) => id !== couponId)
        : [...f.couponIds, couponId],
    }));
  };

  // â”€â”€ All coupons for campaign selection (unpaginated) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    // Load all coupons once for campaign coupon picker
    adminApi.coupons.getAll({}).then((res) => {
      setAllCouponsUnpaged(res.coupons || []);
    }).catch(() => {});
  }, []);

  // All coupons available for campaign selection (we reuse the loaded coupons list)
  const allCouponsForCampaign = useMemo(() => allCouponsUnpaged.length > 0 ? allCouponsUnpaged : coupons, [allCouponsUnpaged, coupons]);

  const totalPages = Math.ceil(totalCount / LIMIT);

  return (
    <div className="management-page">
      {/* â”€â”€ Page header â”€â”€ */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Offers & Promotional Coupons</h1>
          <p className="page-subtitle">
            Manage coupon codes, discount rules, and campaign groups. All changes are saved to MongoDB.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn btn-secondary btn-sm btn-icon" onClick={activeTab === 'coupons' ? loadCoupons : loadCampaigns} title="Refresh">
            <RefreshCw size={15} />
          </button>
          {activeTab === 'coupons' ? (
            <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Create Coupon</button>
          ) : (
            <button className="btn btn-primary" onClick={openCreateCampaign}><Plus size={16} /> Create Campaign</button>
          )}
        </div>
      </div>

      {/* â”€â”€ Tab navigation â”€â”€ */}
      <div style={{ display: 'flex', gap: '0', marginBottom: '1.5rem', borderBottom: '2px solid var(--color-border)' }}>
        {[
          { id: 'coupons', label: 'Coupon Codes', icon: TicketPercent },
          { id: 'campaigns', label: 'Campaign Groups', icon: Layers },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '0.75rem 1.25rem', background: 'none', border: 'none',
                borderBottom: `2px solid ${active ? 'var(--color-warm-accent)' : 'transparent'}`,
                marginBottom: '-2px', cursor: 'pointer',
                fontSize: '0.875rem', fontWeight: active ? 700 : 500,
                color: active ? 'var(--color-primary-chocolate)' : 'var(--color-text-muted)',
              }}
            >
              <Icon size={15} /> {label}
            </button>
          );
        })}
      </div>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          TAB 1: COUPONS
         â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {activeTab === 'coupons' && (
        <>
          {/* Toolbar */}
          <div className="management-toolbar">
            <div className="management-filters">
              <div className="search-bar-wrapper" style={{ minWidth: 240 }}>
                <Search size={15} className="search-bar-icon" />
                <input type="text" className="search-bar-input" placeholder="Search code or descriptionâ€¦"
                  value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
              </div>
              <select className="filter-select" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
                <option value="all">All Types</option>
                <option value="percentage">Percentage Off (%)</option>
                <option value="fixed">Fixed Amount (â‚¹)</option>
                <option value="free_shipping">Free Shipping</option>
              </select>
              <select className="filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="table-cell-muted">{totalCount} coupon{totalCount !== 1 ? 's' : ''}</div>
          </div>

          <div className="admin-card">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-text-muted)' }}>
                <RefreshCw size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
                <p>Loading couponsâ€¦</p>
              </div>
            ) : coupons.length === 0 ? (
              <EmptyState icon={TicketPercent} title="No coupons found" description="Create your first promotional coupon."
                action={search || typeFilter !== 'all' || statusFilter !== 'all'
                  ? <button className="btn btn-secondary btn-sm" onClick={() => { setSearch(''); setTypeFilter('all'); setStatusFilter('all'); setPage(1); }}>Clear Filters</button>
                  : <button className="btn btn-primary btn-sm" onClick={openCreate}><Plus size={14} /> Create Coupon</button>
                } />
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Campaign / Description</th>
                      <th>Code</th>
                      <th>Discount</th>
                      <th>Min Order</th>
                      <th>Usage</th>
                      <th>Per Customer</th>
                      <th>Validity</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.map((coupon) => {
                      const usedPct = coupon.usageLimit ? Math.round(((coupon.usageCount || 0) / coupon.usageLimit) * 100) : 0;
                      const isActive = coupon.status === 'active' && coupon.active;
                      const isExpired = coupon.expiryDate && new Date(coupon.expiryDate) < new Date();
                      return (
                        <tr key={coupon._id || coupon.id}>
                          <td>
                            <span className="table-cell-bold">{coupon.description || coupon.code}</span>
                            {coupon.eligibleCategoryIds?.length > 0 && (
                              <div className="table-cell-muted">{coupon.eligibleCategoryIds.length} categor{coupon.eligibleCategoryIds.length !== 1 ? 'ies' : 'y'} only</div>
                            )}
                          </td>
                          <td>
                            <button type="button" onClick={() => handleCopyCode(coupon.code)}
                              style={{ background: 'var(--color-cream-surface)', border: '1px dashed var(--color-warm-accent)', borderRadius: 'var(--radius-sm)', padding: '3px 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: 'var(--font-size-xs)', fontWeight: 'bold', color: 'var(--color-primary-chocolate)' }}>
                              <code>{coupon.code}</code>
                              <Copy size={11} style={{ color: 'var(--color-text-muted)' }} />
                            </button>
                          </td>
                          <td>
                            <span style={{ fontWeight: 700, color: 'var(--color-warm-accent)' }}>{discountLabel(coupon)}</span>
                            {coupon.maxDiscountAmount > 0 && <div className="table-cell-muted">Cap: {formatINR(coupon.maxDiscountAmount)}</div>}
                          </td>
                          <td>{(coupon.minOrderValue || coupon.minOrder) > 0 ? formatINR(coupon.minOrderValue || coupon.minOrder) : 'None'}</td>
                          <td>
                            <div style={{ fontSize: 'var(--font-size-xs)' }}>
                              <strong>{coupon.usageCount || 0}</strong> / {coupon.usageLimit || 'âˆž'} <span className="table-cell-muted">({usedPct}%)</span>
                            </div>
                            <div style={{ width: '70px', height: '4px', backgroundColor: 'var(--color-border)', borderRadius: '2px', marginTop: '4px' }}>
                              <div style={{ width: `${Math.min(100, usedPct)}%`, height: '100%', backgroundColor: usedPct >= 90 ? 'var(--color-error)' : 'var(--color-warm-accent)', borderRadius: '2px' }} />
                            </div>
                          </td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                              <Users size={12} /> {coupon.perCustomerLimit || 1}Ã—
                            </span>
                          </td>
                          <td>
                            <div style={{ fontSize: 'var(--font-size-xs)' }}>
                              <div>From: {coupon.startDate ? formatDate(coupon.startDate) : 'Now'}</div>
                              <div className={isExpired ? 'table-cell-error' : 'table-cell-muted'}>Until: {coupon.expiryDate ? formatDate(coupon.expiryDate) : 'â€”'}</div>
                            </div>
                          </td>
                          <td>{isExpired ? <span className="status-badge status-error">Expired</span> : <StatusBadge status={coupon.status} />}</td>
                          <td>
                            <div className="table-actions" style={{ justifyContent: 'flex-end', gap: '4px', flexWrap: 'wrap' }}>
                              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openViewCoupon(coupon)} title="View Usage & History"><Eye size={15} /></button>
                              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEdit(coupon)} title="Edit"><Edit2 size={15} /></button>
                              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => handleToggleStatus(coupon)} title={isActive ? 'Deactivate' : 'Activate'} style={{ color: isActive ? 'var(--color-error)' : 'var(--color-success)' }}>
                                {isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                              </button>
                              <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setDeleteConfirmId(coupon._id || coupon.id)} title="Delete" style={{ color: 'var(--color-error)' }}>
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
            {totalPages > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}><ChevronLeft size={16} /></button>
                <span style={{ fontSize: '0.875rem' }}>Page {page} of {totalPages}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}><ChevronRight size={16} /></button>
              </div>
            )}
          </div>
        </>
      )}

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
          TAB 2: CAMPAIGNS
         â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {activeTab === 'campaigns' && (
        <>
          {/* Info banner */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', backgroundColor: 'var(--color-cream-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '1rem', marginBottom: '1.5rem', fontSize: '0.8125rem' }}>
            <Shield size={16} color="var(--color-warm-accent)" style={{ flexShrink: 0, marginTop: '1px' }} />
            <div>
              <strong style={{ color: 'var(--color-primary-chocolate)' }}>Campaign-Level Restriction:</strong>{' '}
              When <em>Restrict one coupon per customer</em> is enabled, a customer who redeems any coupon inside this campaign is blocked from redeeming any other coupon in the same campaign.
              <br />
              <span style={{ color: 'var(--color-text-muted)' }}>Example: Campaign "New Customer Offer" contains WELCOME10, WELCOME20, WELCOME25. If a customer redeems WELCOME10, they cannot use WELCOME20 or WELCOME25.</span>
            </div>
          </div>

          <div className="admin-card">
            {campaignsLoading ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--color-text-muted)' }}>
                <RefreshCw size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
                <p>Loading campaignsâ€¦</p>
              </div>
            ) : campaigns.length === 0 ? (
              <EmptyState icon={Layers} title="No campaigns yet"
                description="Create a campaign to group coupons and optionally restrict customers to one redemption per campaign."
                action={<button className="btn btn-primary btn-sm" onClick={openCreateCampaign}><Plus size={14} /> Create Campaign</button>}
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {campaigns.map((campaign) => {
                  const couponList = campaign.couponIds || [];
                  return (
                    <div key={campaign._id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                      {/* Campaign header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', backgroundColor: 'var(--color-cream-surface)', gap: '1rem', flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-primary-chocolate)' }}>{campaign.name}</span>
                            <StatusBadge status={campaign.status} />
                            {campaign.restrictOnePerCustomer ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.6875rem', fontWeight: 700, color: 'var(--color-warm-accent)', backgroundColor: 'var(--color-cream-bg)', padding: '2px 7px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-warm-accent)30' }}>
                                <Lock size={10} /> RESTRICTED
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.6875rem', fontWeight: 700, color: 'var(--color-text-muted)', backgroundColor: 'var(--color-cream-bg)', padding: '2px 7px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)' }}>
                                <Unlock size={10} /> OPEN
                              </span>
                            )}
                          </div>
                          {campaign.description && <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>{campaign.description}</div>}
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => openEditCampaign(campaign)} title="Edit"><Edit2 size={15} /></button>
                          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setDeleteCampaignId(campaign._id)} title="Delete" style={{ color: 'var(--color-error)' }}><Trash2 size={15} /></button>
                        </div>
                      </div>
                      {/* Coupon list */}
                      {couponList.length === 0 ? (
                        <div style={{ padding: '1rem 1.25rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>No coupons assigned yet. Edit to add coupons.</div>
                      ) : (
                        <div style={{ padding: '0.75rem 1.25rem', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {couponList.map((c) => (
                            <div key={c._id || c} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', backgroundColor: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: '5px 10px', fontSize: '0.8125rem' }}>
                              <code style={{ fontWeight: 700, color: 'var(--color-warm-accent)' }}>{c.code || c}</code>
                              {c.discountValue > 0 && <span style={{ color: 'var(--color-text-muted)' }}>â€” {discountLabel(c)}</span>}
                              {c.status && <StatusBadge status={c.status} />}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* â”€â”€ Create / Edit Coupon Modal â”€â”€ */}
      <Modal isOpen={isFormOpen} onClose={() => setIsFormOpen(false)}
        title={editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create New Coupon'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsFormOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Savingâ€¦' : editingCoupon ? 'Save Changes' : 'Create Coupon'}</button>
          </>
        }
      >
        <div style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
          {formError && <div className="alert alert-error" style={{ marginBottom: '1rem' }}><AlertCircle size={16} /> {formError}</div>}
          <div className="form-section">
            <h4 className="form-section-title">Coupon Details</h4>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label form-label-required">Coupon Code</label>
                <input type="text" className="form-input" placeholder="e.g. WELCOME20" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} style={{ textTransform: 'uppercase', fontWeight: 700 }} disabled={!!editingCoupon} />
                {editingCoupon && <span className="form-helper">Code cannot be changed after creation.</span>}
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" rows={2} placeholder="e.g. 20% off for new customers" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <div className="form-section">
            <h4 className="form-section-title">Discount Configuration</h4>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Discount Type</label>
                <select className="form-select" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
                  {TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              {form.type !== 'free_shipping' && (
                <div className="form-group">
                  <label className="form-label form-label-required">{form.type === 'percentage' ? 'Percentage (%)' : 'Amount (â‚¹)'}</label>
                  <input type="number" min="1" max={form.type === 'percentage' ? 100 : undefined} className="form-input" value={form.discountValue} onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))} />
                </div>
              )}
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Minimum Order Value (â‚¹)</label>
                <input type="number" min="0" className="form-input" value={form.minOrderValue} onChange={(e) => setForm((f) => ({ ...f, minOrderValue: e.target.value }))} placeholder="0 = no minimum" />
              </div>
              {form.type === 'percentage' && (
                <div className="form-group">
                  <label className="form-label">Max Discount Cap (â‚¹)</label>
                  <input type="number" min="0" className="form-input" value={form.maxDiscountAmount} onChange={(e) => setForm((f) => ({ ...f, maxDiscountAmount: e.target.value }))} placeholder="Leave blank = no cap" />
                </div>
              )}
            </div>
          </div>
          <div className="form-section">
            <h4 className="form-section-title">Validity & Usage Limits</h4>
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
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Global Usage Limit</label>
                <input type="number" min="1" className="form-input" value={form.usageLimit} onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))} />
                <span className="form-helper">Total uses across all customers</span>
              </div>
              <div className="form-group">
                <label className="form-label">Per-Customer Limit</label>
                <input type="number" min="1" className="form-input" value={form.perCustomerLimit} onChange={(e) => setForm((f) => ({ ...f, perCustomerLimit: e.target.value }))} />
                <span className="form-helper">Max uses per individual customer</span>
              </div>
            </div>
          </div>
          {categories.length > 0 && (
            <div className="form-section">
              <h4 className="form-section-title">Category Restrictions</h4>
              <p className="form-section-desc">Leave all unchecked to apply storewide.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {categories.map((cat) => {
                  const sel = form.eligibleCategoryIds.includes(cat._id || cat.id);
                  return (
                    <button key={cat._id || cat.id} type="button" onClick={() => toggleCategory(cat._id || cat.id)} className={`btn btn-sm ${sel ? 'btn-primary' : 'btn-secondary'}`} style={{ fontSize: '11px' }}>
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* â”€â”€ View Coupon Details Modal â”€â”€ */}
      <Modal isOpen={!!viewingCoupon} onClose={() => setViewingCoupon(null)} title="Coupon Usage & Customer Redemption History" size="lg"
        footer={<button className="btn btn-secondary" onClick={() => setViewingCoupon(null)}>Close</button>}
      >
        {viewingCoupon && (
          <div style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-xl)' }}>{viewingCoupon.description || viewingCoupon.code}</h3>
                <code style={{ fontSize: 'var(--font-size-base)', fontWeight: 700, color: 'var(--color-warm-accent)' }}>{viewingCoupon.code}</code>
              </div>
              <StatusBadge status={viewingCoupon.status} />
            </div>
            <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', fontSize: 'var(--font-size-xs)', marginBottom: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)' }}>
                <div><strong>Discount:</strong> {discountLabel(viewingCoupon)}</div>
                <div><strong>Min Order:</strong> {(viewingCoupon.minOrderValue || viewingCoupon.minOrder) > 0 ? formatINR(viewingCoupon.minOrderValue || viewingCoupon.minOrder) : 'None'}</div>
                {viewingCoupon.maxDiscountAmount > 0 && <div><strong>Max Cap:</strong> {formatINR(viewingCoupon.maxDiscountAmount)}</div>}
                <div><strong>Global Usage:</strong> {viewingCoupon.usageCount || 0} / {viewingCoupon.usageLimit || '∞'}</div>
                <div><strong>Per Customer:</strong> {viewingCoupon.perCustomerLimit || 1}×</div>
                <div><strong>Start:</strong> {viewingCoupon.startDate ? formatDate(viewingCoupon.startDate) : 'Immediate'}</div>
                <div><strong>Expires:</strong> {viewingCoupon.expiryDate ? formatDate(viewingCoupon.expiryDate) : '—'}</div>
              </div>
            </div>

            {/* Live Usage Statistics & Redemption History */}
            <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '0.625rem' }}>
              Usage Statistics &amp; Customer Redemption History
            </h4>
            {redemptionLoading ? (
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>Loading redemption history…</p>
            ) : redemptionData ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '1rem' }}>
                  <div style={{ padding: '0.625rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-primary-chocolate)' }}>{redemptionData.stats?.activeRedemptions ?? 0}</div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>Active Uses</div>
                  </div>
                  <div style={{ padding: '0.625rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-warm-accent)' }}>{redemptionData.stats?.uniqueCustomers ?? 0}</div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>Customers</div>
                  </div>
                  <div style={{ padding: '0.625rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-success)' }}>{formatINR(redemptionData.stats?.totalDiscountGranted ?? 0)}</div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>Total Saved</div>
                  </div>
                  <div style={{ padding: '0.625rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-text-secondary)' }}>{redemptionData.stats?.cancelledRedemptions ?? 0}</div>
                    <div style={{ fontSize: '0.6875rem', color: 'var(--color-text-muted)' }}>Reversed</div>
                  </div>
                </div>

                {redemptionData.redemptions?.length === 0 ? (
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', padding: '0.75rem', background: 'var(--color-cream-surface)', borderRadius: 'var(--radius-sm)' }}>
                    No customer redemptions recorded for this coupon yet.
                  </p>
                ) : (
                  <div className="admin-table-wrapper">
                    <table className="admin-table" style={{ fontSize: '0.75rem' }}>
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Order #</th>
                          <th>Discount</th>
                          <th>Date</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {redemptionData.redemptions.map((r, i) => (
                          <tr key={`${r.orderId}-${i}`}>
                            <td>
                              <div className="table-cell-bold">{r.customerName}</div>
                              <div className="table-cell-muted">{r.customerEmail}</div>
                            </td>
                            <td><code>{r.orderNumber}</code></td>
                            <td>{formatINR(r.discountAmount)}</td>
                            <td>{formatDate(r.usedAt)}</td>
                            <td><StatusBadge status={r.cancelled ? 'cancelled' : 'completed'} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}
      </Modal>

      {/* â”€â”€ Create / Edit Campaign Modal â”€â”€ */}
      <Modal isOpen={isCampaignFormOpen} onClose={() => setIsCampaignFormOpen(false)}
        title={editingCampaign ? `Edit Campaign: ${editingCampaign.name}` : 'Create Campaign Group'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsCampaignFormOpen(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSaveCampaign} disabled={isSavingCampaign}>{isSavingCampaign ? 'Savingâ€¦' : editingCampaign ? 'Save Changes' : 'Create Campaign'}</button>
          </>
        }
      >
        <div style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
          {campaignFormError && <div className="alert alert-error" style={{ marginBottom: '1rem' }}><AlertCircle size={16} /> {campaignFormError}</div>}

          <div className="form-section">
            <h4 className="form-section-title">Campaign Details</h4>
            <div className="form-group">
              <label className="form-label form-label-required">Campaign Name</label>
              <input type="text" className="form-input" placeholder="e.g. New Customer Offer" value={campaignForm.name} onChange={(e) => setCampaignForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" rows={2} placeholder="Describe the campaign purposeâ€¦" value={campaignForm.description} onChange={(e) => setCampaignForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={campaignForm.status} onChange={(e) => setCampaignForm((f) => ({ ...f, status: e.target.value }))}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h4 className="form-section-title">Cross-Coupon Restriction</h4>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', padding: '10px', borderRadius: 'var(--radius-sm)', border: `1px solid ${campaignForm.restrictOnePerCustomer ? 'var(--color-warm-accent)' : 'var(--color-border)'}`, backgroundColor: campaignForm.restrictOnePerCustomer ? 'var(--color-cream-surface)' : 'var(--color-white)' }}>
              <input type="checkbox" checked={campaignForm.restrictOnePerCustomer} onChange={(e) => setCampaignForm((f) => ({ ...f, restrictOnePerCustomer: e.target.checked }))} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-primary-chocolate)' }}>
                  Restrict to one coupon per customer
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                  When enabled: if a customer redeems any coupon in this campaign, all other coupons in this campaign are automatically blocked for that customer.
                </div>
              </div>
            </label>
          </div>

          <div className="form-section">
            <h4 className="form-section-title">Assigned Coupons ({campaignForm.couponIds.length} selected)</h4>
            <p className="form-section-desc">Select the coupon codes that belong to this campaign group.</p>
            {allCouponsForCampaign.length === 0 ? (
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>No coupons available. Create coupons first in the Coupon Codes tab.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '240px', overflowY: 'auto', paddingRight: '4px' }}>
                {allCouponsForCampaign.map((coupon) => {
                  const couponId = coupon._id || coupon.id;
                  const isSelected = campaignForm.couponIds.includes(couponId);
                  return (
                    <label key={couponId} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: `1px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`, backgroundColor: isSelected ? 'var(--color-cream-surface)' : 'var(--color-white)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={isSelected} onChange={() => toggleCampaignCoupon(couponId)} />
                      <code style={{ fontWeight: 700, color: 'var(--color-warm-accent)', fontSize: '0.8125rem' }}>{coupon.code}</code>
                      <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', flex: 1 }}>{discountLabel(coupon)}</span>
                      <StatusBadge status={coupon.status} />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Delete Coupon */}
      <ConfirmDialog isOpen={!!deleteConfirmId} title="Delete Coupon?" description="Customers will no longer be able to apply this code at checkout. This action cannot be undone." confirmLabel="Delete Coupon" cancelLabel="Cancel" onConfirm={handleDelete} onCancel={() => setDeleteConfirmId(null)} />

      {/* Delete Campaign */}
      <ConfirmDialog isOpen={!!deleteCampaignId} title="Delete Campaign?" description="The campaign restriction will be removed. The individual coupons themselves are NOT deleted and remain active." confirmLabel="Delete Campaign" cancelLabel="Cancel" onConfirm={handleDeleteCampaign} onCancel={() => setDeleteCampaignId(null)} />
    </div>
  );
}
