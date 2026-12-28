import { useState, useMemo } from 'react';
import {
  MapPin,
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  ExternalLink,
  Phone,
  Mail,
  Clock,
  Upload,
  AlertCircle,
  Building,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function StoresPage() {
  const { stores, addStore, updateStore, deleteStore } = useData();
  const { addToast } = useAdmin();

  // Search & Filters
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStore, setEditingStore] = useState(null);
  const [viewingStore, setViewingStore] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Form State
  const initialFormState = {
    name: '',
    mainImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
    galleryImages: [],
    address: '',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    phone: '+91 22 2284 5500',
    email: 'boutique@killeonbags.com',
    openingHours: 'Mon – Sun: 10:30 AM – 9:00 PM',
    status: 'active',
    mapUrl: '',
    isDemo: true,
  };

  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState('');
  const [selectedMainFile, setSelectedMainFile] = useState(null);
  const [mainPreviewUrl, setMainPreviewUrl] = useState('');

  const cleanupPreviews = () => {
    if (mainPreviewUrl) {
      URL.revokeObjectURL(mainPreviewUrl);
      setMainPreviewUrl('');
    }
    setSelectedMainFile(null);
  };

  // Unique list of cities for filter
  const uniqueCities = useMemo(() => {
    return Array.from(new Set(stores.map((s) => s.city).filter(Boolean)));
  }, [stores]);

  // Filtered store records
  const filteredStores = useMemo(() => {
    return stores.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.city.toLowerCase().includes(search.toLowerCase()) ||
        s.address.toLowerCase().includes(search.toLowerCase()) ||
        s.state.toLowerCase().includes(search.toLowerCase());

      const matchesCity = cityFilter === 'all' || s.city === cityFilter;
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;

      return matchesSearch && matchesCity && matchesStatus;
    });
  }, [stores, search, cityFilter, statusFilter]);

  // Open Create Form
  const handleOpenCreate = () => {
    cleanupPreviews();
    setEditingStore(null);
    setFormData(initialFormState);
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEdit = (store) => {
    cleanupPreviews();
    setEditingStore(store);
    setFormData({
      name: store.name,
      mainImage: store.mainImage || '',
      galleryImages: store.galleryImages || [],
      address: store.address,
      city: store.city,
      state: store.state,
      pincode: store.pincode,
      phone: store.phone || '',
      email: store.email || '',
      openingHours: store.openingHours || '',
      status: store.status || 'active',
      mapUrl: store.mapUrl || '',
      isDemo: store.isDemo !== undefined ? store.isDemo : true,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Image Upload File Handler (No Base64 - Uses Object URL & Native File)
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type)) {
      setFormError('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image size exceeds 5MB limit.');
      return;
    }

    if (mainPreviewUrl) URL.revokeObjectURL(mainPreviewUrl);
    const objectUrl = URL.createObjectURL(file);
    setSelectedMainFile(file);
    setMainPreviewUrl(objectUrl);
    setFormError('');
    e.target.value = '';
  };

  const handleRemoveMainImage = () => {
    cleanupPreviews();
    setFormData((prev) => ({ ...prev, mainImage: '' }));
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim() || !formData.city.trim() || !formData.address.trim()) {
      setFormError('Store name, city, and physical address are required.');
      return;
    }

    const mapUrl =
      formData.mapUrl.trim() ||
      `https://maps.google.com/?q=${encodeURIComponent(`${formData.name} ${formData.address} ${formData.city}`)}`;

    let payload;
    if (selectedMainFile) {
      const fd = new FormData();
      fd.append('name', formData.name.trim());
      fd.append('address', formData.address.trim());
      fd.append('city', formData.city.trim());
      fd.append('state', formData.state.trim());
      if (formData.pincode) fd.append('pincode', formData.pincode.trim());
      if (formData.phone) fd.append('phone', formData.phone.trim());
      if (formData.email) fd.append('email', formData.email.trim());
      if (formData.openingHours) fd.append('openingHours', formData.openingHours.trim());
      fd.append('status', formData.status || 'active');
      fd.append('mapUrl', mapUrl);
      fd.append('isDemo', String(formData.isDemo));
      fd.append('mainImage', selectedMainFile);
      payload = fd;
    } else {
      payload = {
        ...formData,
        mapUrl,
      };
    }

    if (editingStore) {
      const res = await updateStore(editingStore.id, payload);
      if (res && res.success === false) {
        setFormError(res.error || 'Failed to update store.');
        return;
      }
      addToast(`Store "${formData.name}" updated successfully.`, 'success');
    } else {
      const res = await addStore(payload);
      if (res && res.success === false) {
        setFormError(res.error || 'Failed to create store.');
        return;
      }
      addToast(`Store "${formData.name}" created successfully.`, 'success');
    }

    cleanupPreviews();
    setIsFormOpen(false);
  };

  // Delete Action
  const handleDelete = () => {
    if (!deleteConfirmId) return;

    deleteStore(deleteConfirmId);
    addToast('Store record removed.', 'success');
    setDeleteConfirmId(null);
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Offline Store Management</h1>
          <p className="page-subtitle">
            Configure luxury boutiques, brand studios, and map coordinates for customer store locator.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleOpenCreate}
          id="btn-add-store"
        >
          <Plus size={16} />
          Add Store
        </button>
      </div>

      {/* Toolbar */}
      <div className="management-toolbar">
        <div className="management-filters">
          <div className="search-bar-wrapper" style={{ minWidth: 260 }}>
            <Search size={15} className="search-bar-icon" />
            <input
              type="text"
              className="search-bar-input"
              placeholder="Search store name, city, address…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="store-search-input"
            />
          </div>

          <select
            className="filter-select"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            id="store-city-filter"
          >
            <option value="all">All Cities</option>
            {uniqueCities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            id="store-status-filter"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Boutiques</option>
            <option value="coming_soon">Coming Soon</option>
            <option value="closed">Closed / Inactive</option>
          </select>
        </div>

        <div className="table-cell-muted">
          Showing <strong>{filteredStores.length}</strong> of{' '}
          <strong>{stores.length}</strong> store locations
        </div>
      </div>

      {/* Store Cards Grid */}
      {filteredStores.length === 0 ? (
        <div className="admin-card">
          <EmptyState
            icon={Building}
            title="No store locations found"
            description="No stores match your search criteria or city filter."
            action={
              (search || cityFilter !== 'all' || statusFilter !== 'all') ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSearch('');
                    setCityFilter('all');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </button>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={handleOpenCreate}>
                  <Plus size={14} /> Add Store
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="stores-grid" id="stores-grid">
          {filteredStores.map((store) => (
            <div key={store.id} className="store-card">
              <div style={{ position: 'relative' }}>
                <img
                  src={store.mainImage || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80'}
                  alt={store.name}
                  className="store-card-img"
                />
                <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 4 }}>
                  {store.isDemo && (
                    <span
                      style={{
                        background: 'rgba(36,23,16,0.85)',
                        color: 'var(--color-ivory-cream)',
                        fontSize: '10px',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        fontWeight: 'bold',
                        letterSpacing: '0.05em',
                      }}
                    >
                      DEMO
                    </span>
                  )}
                  <StatusBadge status={store.status === 'coming_soon' ? 'draft' : store.status} />
                </div>
              </div>

              <div className="store-card-body">
                <h3 className="store-card-name">{store.name}</h3>

                <div className="store-card-meta">
                  <MapPin size={13} style={{ color: 'var(--color-warm-accent)', flexShrink: 0, marginTop: 2 }} />
                  <span>{store.address}, {store.city}, {store.state} — {store.pincode}</span>
                </div>

                {store.openingHours && (
                  <div className="store-card-meta">
                    <Clock size={13} style={{ color: 'var(--color-text-muted)', flexShrink: 0, marginTop: 2 }} />
                    <span>{store.openingHours}</span>
                  </div>
                )}

                {store.phone && (
                  <div className="store-card-meta">
                    <Phone size={13} style={{ color: 'var(--color-text-muted)', flexShrink: 0, marginTop: 2 }} />
                    <span>{store.phone}</span>
                  </div>
                )}
              </div>

              <div className="store-card-footer">
                <a
                  href={store.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost btn-sm"
                  style={{ gap: 4, padding: '4px 6px' }}
                >
                  <ExternalLink size={13} />
                  Google Maps
                </a>

                <div className="table-actions">
                  <button
                    className="btn btn-ghost btn-sm btn-icon"
                    onClick={() => setViewingStore(store)}
                    title="View Details"
                  >
                    <Eye size={14} />
                  </button>
                  <button
                    className="btn btn-ghost btn-sm btn-icon"
                    onClick={() => handleOpenEdit(store)}
                    title="Edit Store"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    className="btn btn-ghost btn-sm btn-icon"
                    onClick={() => setDeleteConfirmId(store.id)}
                    title="Delete Store"
                    style={{ color: 'var(--color-error)' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Store Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingStore ? `Edit Store: ${editingStore.name}` : 'Add New Boutique Location'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsFormOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleSubmit} id="store-submit-btn">
              {editingStore ? 'Save Changes' : 'Create Store Location'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
          {formError && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--space-md)' }}>
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label form-label-required">Store Name / Branch</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Killeon Bags — Colaba Flagship"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Store Status</label>
              <select
                className="form-select"
                value={formData.status}
                onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
              >
                <option value="active">Active (Open to Public)</option>
                <option value="coming_soon">Coming Soon (Announced)</option>
                <option value="closed">Temporarily Closed</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label form-label-required">Complete Physical Address</label>
            <textarea
              className="form-textarea"
              placeholder="Shop / Unit number, building name, street, nearby landmark"
              value={formData.address}
              onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
              rows={2}
              required
            />
          </div>

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label form-label-required">City</label>
              <input
                type="text"
                className="form-input"
                placeholder="Mumbai"
                value={formData.city}
                onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">State</label>
              <input
                type="text"
                className="form-input"
                placeholder="Maharashtra"
                value={formData.state}
                onChange={(e) => setFormData((prev) => ({ ...prev, state: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">PIN Code</label>
              <input
                type="text"
                className="form-input"
                placeholder="400001"
                value={formData.pincode}
                onChange={(e) => setFormData((prev) => ({ ...prev, pincode: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Contact Phone</label>
              <input
                type="tel"
                className="form-input"
                placeholder="+91 22 2284 5500"
                value={formData.phone}
                onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contact Email</label>
              <input
                type="email"
                className="form-input"
                placeholder="colaba@killeonbags.com"
                value={formData.email}
                onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Opening Hours</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Mon – Sun: 10:30 AM – 9:00 PM"
              value={formData.openingHours}
              onChange={(e) => setFormData((prev) => ({ ...prev, openingHours: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Google Maps URL or Coordinates</label>
            <input
              type="url"
              className="form-input"
              placeholder="https://maps.google.com/?q=... (auto-generated if empty)"
              value={formData.mapUrl}
              onChange={(e) => setFormData((prev) => ({ ...prev, mapUrl: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Boutique Facade Image</label>
            <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
              {(mainPreviewUrl || formData.mainImage) ? (
                <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                  <img
                    src={mainPreviewUrl || formData.mainImage}
                    alt=""
                    className="image-preview-img"
                    style={{ width: 140, height: 90, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                  />
                  <button
                    type="button"
                    className="image-preview-remove"
                    onClick={handleRemoveMainImage}
                    title="Remove image"
                  >
                    ×
                  </button>
                  {mainPreviewUrl && (
                    <span style={{
                      position: 'absolute', bottom: 2, left: 2,
                      background: 'var(--color-primary-chocolate)', color: '#fff',
                      fontSize: '8px', padding: '1px 3px', borderRadius: '2px', fontWeight: 600
                    }}>
                      New File
                    </span>
                  )}
                </div>
              ) : (
                <label className="image-upload-box" style={{ flex: 1, cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/jpg"
                    style={{ display: 'none' }}
                    onChange={handleImageUpload}
                  />
                  <Upload size={20} style={{ color: 'var(--color-warm-accent)', margin: '0 auto 4px' }} />
                  <div style={{ fontSize: 'var(--font-size-xs)' }}>Upload store photo</div>
                  <div className="form-helper">PNG, JPG, or WebP up to 5MB (Uploads via Cloudinary)</div>
                </label>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Store Preview Modal */}
      <Modal
        isOpen={!!viewingStore}
        onClose={() => setViewingStore(null)}
        title="Store Boutique Details"
        size="md"
        footer={
          <button className="btn btn-secondary" onClick={() => setViewingStore(null)}>
            Close
          </button>
        }
      >
        {viewingStore && (
          <div>
            <img
              src={viewingStore.mainImage}
              alt=""
              style={{
                width: '100%',
                height: 200,
                objectFit: 'cover',
                borderRadius: 'var(--radius-md)',
                marginBottom: 'var(--space-md)',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-xs)' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-xl)' }}>
                {viewingStore.name}
              </h3>
              <StatusBadge status={viewingStore.status === 'coming_soon' ? 'draft' : viewingStore.status} />
            </div>

            <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', fontSize: 'var(--font-size-sm)', marginTop: 'var(--space-md)' }}>
              <div style={{ marginBottom: 6 }}>
                <strong>Address:</strong> {viewingStore.address}, {viewingStore.city}, {viewingStore.state} — {viewingStore.pincode}
              </div>
              <div style={{ marginBottom: 6 }}>
                <strong>Hours:</strong> {viewingStore.openingHours}
              </div>
              <div style={{ marginBottom: 6 }}>
                <strong>Phone:</strong> {viewingStore.phone}
              </div>
              <div style={{ marginBottom: 6 }}>
                <strong>Email:</strong> {viewingStore.email}
              </div>
              <div>
                <strong>Google Maps:</strong>{' '}
                <a href={viewingStore.mapUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-warm-accent)', textDecoration: 'underline' }}>
                  Open Directions in Maps
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Store Location?"
        description="Are you sure you want to remove this offline boutique record from the customer store locator?"
        confirmLabel="Yes, Delete Store"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
