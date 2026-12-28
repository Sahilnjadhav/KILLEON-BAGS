import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Layers,
  Tag,
  Package,
  Upload,
  AlertCircle,
  Image as ImageIcon,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function SubcategoriesPage() {
  const {
    categories,
    subcategories,
    addSubcategory,
    updateSubcategory,
    deleteSubcategory,
    getCategoryName,
    getSubcategoryProductCount,
  } = useData();
  const { addToast } = useAdmin();

  // Filters & Search
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSubcategory, setEditingSubcategory] = useState(null);
  const [viewingSubcategory, setViewingSubcategory] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    categoryId: '',
    slug: '',
    description: '',
    image: '',
    status: 'active',
  });
  const [formError, setFormError] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const cleanupPreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
    setSelectedFile(null);
  };

  // Filtered subcategories
  const filteredSubcategories = useMemo(() => {
    return subcategories.filter((sub) => {
      const matchesSearch =
        sub.name.toLowerCase().includes(search.toLowerCase()) ||
        sub.description?.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || sub.categoryId === categoryFilter;
      const matchesStatus = statusFilter === 'all' || sub.status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [subcategories, search, categoryFilter, statusFilter]);

  // Open Create Form
  const handleOpenCreate = () => {
    cleanupPreview();
    setEditingSubcategory(null);
    setFormData({
      name: '',
      categoryId: categories[0]?.id || '',
      slug: '',
      description: '',
      image: '',
      status: 'active',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEdit = (sub) => {
    cleanupPreview();
    setEditingSubcategory(sub);
    setFormData({
      name: sub.name,
      categoryId: sub.categoryId,
      slug: sub.slug,
      description: sub.description || '',
      image: sub.image || '',
      status: sub.status,
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Handle Image File Upload Preview (No Base64 - Uses Object URL & Native File)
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

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const objectUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
    setFormError('');
    e.target.value = '';
  };

  const handleRemoveImage = () => {
    cleanupPreview();
    setFormData((prev) => ({ ...prev, image: '' }));
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Subcategory name is required.');
      return;
    }

    if (!formData.categoryId) {
      setFormError('Please select a parent category.');
      return;
    }

    let payload;
    if (selectedFile) {
      const fd = new FormData();
      fd.append('name', formData.name.trim());
      fd.append('categoryId', formData.categoryId);
      if (formData.slug) fd.append('slug', formData.slug.trim());
      if (formData.description) fd.append('description', formData.description.trim());
      fd.append('status', formData.status || 'active');
      fd.append('image', selectedFile);
      payload = fd;
    } else {
      payload = {
        name: formData.name.trim(),
        categoryId: formData.categoryId,
        slug: formData.slug ? formData.slug.trim() : undefined,
        description: formData.description?.trim() || '',
        status: formData.status || 'active',
        image: formData.image || '',
      };
    }

    if (editingSubcategory) {
      const res = await updateSubcategory(editingSubcategory.id, payload);
      if (!res.success) {
        setFormError(res.error);
        return;
      }
      addToast(`Subcategory "${formData.name}" updated successfully.`, 'success');
    } else {
      const res = await addSubcategory(payload);
      if (!res.success) {
        setFormError(res.error);
        return;
      }
      addToast(`Subcategory "${formData.name}" created successfully.`, 'success');
    }

    cleanupPreview();
    setIsFormOpen(false);
  };

  // Delete Action
  const handleDelete = () => {
    if (!deleteConfirmId) return;

    const res = deleteSubcategory(deleteConfirmId);
    if (!res.success) {
      addToast(res.error, 'error', 5000);
    } else {
      addToast('Subcategory deleted successfully.', 'success');
    }
    setDeleteConfirmId(null);
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Subcategory Management</h1>
          <p className="page-subtitle">
            Manage secondary bag categories linked hierarchically to parent collections.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleOpenCreate}
          id="btn-add-subcategory"
        >
          <Plus size={16} />
          Add Subcategory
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
              placeholder="Search subcategory..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="subcategory-search-input"
            />
          </div>

          <select
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            id="subcategory-parent-filter"
          >
            <option value="all">All Parent Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            id="subcategory-status-filter"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="table-cell-muted">
          Showing <strong>{filteredSubcategories.length}</strong> of{' '}
          <strong>{subcategories.length}</strong> subcategories
        </div>
      </div>

      {/* Table */}
      <div className="admin-card">
        {filteredSubcategories.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No subcategories found"
            description="No subcategories match the chosen filters or search term."
            action={
              (search || categoryFilter !== 'all' || statusFilter !== 'all') ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </button>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={handleOpenCreate}>
                  <Plus size={14} /> Add Subcategory
                </button>
              )
            }
          />
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table" id="subcategories-table">
              <thead>
                <tr>
                  <th>Subcategory</th>
                  <th>Parent Category</th>
                  <th>Slug</th>
                  <th>Description</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="table-col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubcategories.map((sub) => {
                  const parentName = getCategoryName(sub.categoryId);
                  const prodCount = getSubcategoryProductCount(sub.id);
                  return (
                    <tr key={sub.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          {sub.image ? (
                            <img
                              src={sub.image}
                              alt={sub.name}
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 'var(--radius-sm)',
                                objectFit: 'cover',
                                border: '1px solid var(--color-border)',
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 'var(--radius-sm)',
                                backgroundColor: 'var(--color-cream-surface)',
                                border: '1px solid var(--color-border)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--color-text-muted)',
                              }}
                            >
                              <ImageIcon size={16} />
                            </div>
                          )}
                          <div>
                            <span className="table-cell-bold">{sub.name}</span>
                            <div className="table-cell-muted">ID: {sub.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className="status-badge"
                          style={{
                            backgroundColor: 'var(--color-warm-accent-light)',
                            color: 'var(--color-primary-chocolate)',
                            fontWeight: 600,
                          }}
                        >
                          <Tag size={12} />
                          {parentName}
                        </span>
                      </td>
                      <td>
                        <code style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-warm-accent)' }}>
                          /{sub.slug}
                        </code>
                      </td>
                      <td style={{ maxWidth: 240, whiteSpace: 'normal', fontSize: 'var(--font-size-xs)' }}>
                        {sub.description || '—'}
                      </td>
                      <td>
                        <span className="status-badge status-neutral">
                          <Package size={12} />
                          {prodCount} products
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="table-cell-muted">{sub.createdAt}</td>
                      <td className="table-col-actions">
                        <div className="table-actions">
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setViewingSubcategory(sub)}
                            title="View Details"
                            aria-label={`View ${sub.name} details`}
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => handleOpenEdit(sub)}
                            title="Edit Subcategory"
                            aria-label={`Edit ${sub.name}`}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon action-delete"
                            onClick={() => setDeleteConfirmId(sub.id)}
                            title="Delete Subcategory"
                            aria-label={`Delete ${sub.name}`}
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
      </div>

      {/* Add / Edit Subcategory Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingSubcategory ? 'Edit Subcategory' : 'Create New Subcategory'}
        size="md"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsFormOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleSubmit} id="subcategory-submit-btn">
              {editingSubcategory ? 'Save Changes' : 'Create Subcategory'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="subcategory-form">
          {formError && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--space-md)' }}>
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label form-label-required">Parent Category</label>
            <select
              className="form-select"
              value={formData.categoryId}
              onChange={(e) => setFormData((prev) => ({ ...prev, categoryId: e.target.value }))}
              required
            >
              <option value="" disabled>Select parent category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="form-helper">Establishes the primary navigational hierarchy.</span>
          </div>

          <div className="form-group">
            <label className="form-label form-label-required">Subcategory Name</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Work Totes"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">URL Slug (Optional)</label>
            <input
              type="text"
              className="form-input"
              placeholder="Auto-generated if left blank"
              value={formData.slug}
              onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              placeholder="Detailed description of this subcategory..."
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              rows={3}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Subcategory Image</label>
            <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
              {(previewUrl || formData.image) ? (
                <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                  <img
                    src={previewUrl || formData.image}
                    alt="Subcategory Preview"
                    className="image-preview-img"
                    style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                  />
                  <button
                    type="button"
                    className="image-preview-remove"
                    onClick={handleRemoveImage}
                    title="Remove image"
                  >
                    ×
                  </button>
                  {previewUrl && (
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
                  <div style={{ fontSize: 'var(--font-size-xs)' }}>Upload subcategory image</div>
                  <div className="form-helper">PNG, JPG up to 5MB (Uploads via Cloudinary)</div>
                </label>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* View Subcategory Modal */}
      <Modal
        isOpen={!!viewingSubcategory}
        onClose={() => setViewingSubcategory(null)}
        title="Subcategory Details"
        size="md"
        footer={
          <button className="btn btn-secondary" onClick={() => setViewingSubcategory(null)}>
            Close
          </button>
        }
      >
        {viewingSubcategory && (
          <div>
            {viewingSubcategory.image && (
              <img
                src={viewingSubcategory.image}
                alt={viewingSubcategory.name}
                style={{
                  width: '100%',
                  height: 160,
                  objectFit: 'cover',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: 'var(--space-md)',
                }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-sm)' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-lg)' }}>
                {viewingSubcategory.name}
              </h3>
              <StatusBadge status={viewingSubcategory.status} />
            </div>

            <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-md)', fontSize: 'var(--font-size-sm)' }}>
              {viewingSubcategory.description || 'No description provided.'}
            </p>

            <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', fontSize: 'var(--font-size-xs)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)' }}>
                <div><strong>Parent Category:</strong> {getCategoryName(viewingSubcategory.categoryId)}</div>
                <div><strong>URL Slug:</strong> /{viewingSubcategory.slug}</div>
                <div><strong>Products Count:</strong> {getSubcategoryProductCount(viewingSubcategory.id)}</div>
                <div><strong>Created On:</strong> {viewingSubcategory.createdAt}</div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Subcategory?"
        description="Are you sure you want to delete this subcategory? If products are assigned to it, deletion will be blocked to safeguard catalogue structure."
        confirmLabel="Yes, Delete Subcategory"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
