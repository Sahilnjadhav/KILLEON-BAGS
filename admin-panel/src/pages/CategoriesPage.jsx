import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  Package,
  Layers,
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

export default function CategoriesPage() {
  const { categories, addCategory, updateCategory, deleteCategory, getCategoryProductCount } = useData();
  const { addToast } = useAdmin();

  // Filters & Search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [viewingCategory, setViewingCategory] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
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

  // Filtered categories
  const filteredCategories = useMemo(() => {
    return categories.filter((cat) => {
      const matchesSearch =
        cat.name.toLowerCase().includes(search.toLowerCase()) ||
        cat.description?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' || cat.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  // Open Create Form
  const handleOpenCreate = () => {
    cleanupPreview();
    setEditingCategory(null);
    setFormData({
      name: '',
      slug: '',
      description: '',
      image: '',
      status: 'active',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEdit = (category) => {
    cleanupPreview();
    setEditingCategory(category);
    setFormData({
      name: category.name,
      slug: category.slug,
      description: category.description || '',
      image: category.image || '',
      status: category.status,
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

  // Save (Create or Update)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim()) {
      setFormError('Category name is required.');
      return;
    }

    // Build payload: use FormData if new binary file is selected
    let payload;
    if (selectedFile) {
      const fd = new FormData();
      fd.append('name', formData.name.trim());
      if (formData.slug) fd.append('slug', formData.slug.trim());
      if (formData.description) fd.append('description', formData.description.trim());
      fd.append('status', formData.status || 'active');
      fd.append('image', selectedFile);
      payload = fd;
    } else {
      payload = {
        name: formData.name.trim(),
        slug: formData.slug ? formData.slug.trim() : undefined,
        description: formData.description?.trim() || '',
        status: formData.status || 'active',
        image: formData.image || '',
      };
    }

    if (editingCategory) {
      const res = await updateCategory(editingCategory.id, payload);
      if (!res.success) {
        setFormError(res.error);
        return;
      }
      addToast(`Category "${formData.name}" updated successfully.`, 'success');
    } else {
      const res = await addCategory(payload);
      if (!res.success) {
        setFormError(res.error);
        return;
      }
      addToast(`Category "${formData.name}" created successfully.`, 'success');
    }

    cleanupPreview();
    setIsFormOpen(false);
  };

  // Toggle Status
  const handleToggleStatus = (category) => {
    const newStatus = category.status === 'active' ? 'inactive' : 'active';
    updateCategory(category.id, { status: newStatus });
    addToast(
      `Category marked as ${newStatus === 'active' ? 'Active' : 'Inactive'}.`,
      'info'
    );
  };

  // Delete Action
  const handleDelete = () => {
    if (!deleteConfirmId) return;

    const res = deleteCategory(deleteConfirmId);
    if (!res.success) {
      addToast(res.error, 'error', 5000);
    } else {
      addToast('Category deleted successfully.', 'success');
    }
    setDeleteConfirmId(null);
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Category Management</h1>
          <p className="page-subtitle">
            Organise luxury handbag collections, sub-tiers, and catalogue navigation.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleOpenCreate}
          id="btn-add-category"
        >
          <Plus size={16} />
          Add Category
        </button>
      </div>

      {/* Toolbar: Search, Filter, Stats */}
      <div className="management-toolbar">
        <div className="management-filters">
          <div className="search-bar-wrapper" style={{ minWidth: 260 }}>
            <Search size={15} className="search-bar-icon" />
            <input
              type="text"
              className="search-bar-input"
              placeholder="Search category name or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="category-search-input"
            />
          </div>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            id="category-status-filter"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        <div className="table-cell-muted">
          Showing <strong>{filteredCategories.length}</strong> of{' '}
          <strong>{categories.length}</strong> categories
        </div>
      </div>

      {/* Categories Table / Card Grid */}
      <div className="admin-card">
        {filteredCategories.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No categories found"
            description={
              search || statusFilter !== 'all'
                ? 'Try adjusting your search query or filter selection.'
                : 'Get started by creating your first bag category.'
            }
            action={
              (search || statusFilter !== 'all') ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </button>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={handleOpenCreate}>
                  <Plus size={14} /> Add Category
                </button>
              )
            }
          />
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table" id="categories-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Slug</th>
                  <th>Description</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="table-col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCategories.map((cat) => {
                  const prodCount = getCategoryProductCount(cat.id);
                  return (
                    <tr key={cat.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          {cat.image ? (
                            <img
                              src={cat.image}
                              alt={cat.name}
                              style={{
                                width: 42,
                                height: 42,
                                borderRadius: 'var(--radius-sm)',
                                objectFit: 'cover',
                                border: '1px solid var(--color-border)',
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 42,
                                height: 42,
                                borderRadius: 'var(--radius-sm)',
                                backgroundColor: 'var(--color-cream-surface)',
                                border: '1px solid var(--color-border)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'var(--color-text-muted)',
                              }}
                            >
                              <ImageIcon size={18} />
                            </div>
                          )}
                          <div>
                            <span className="table-cell-bold">{cat.name}</span>
                            <div className="table-cell-muted">ID: {cat.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <code style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-warm-accent)' }}>
                          /{cat.slug}
                        </code>
                      </td>
                      <td style={{ maxWidth: 280, whiteSpace: 'normal', fontSize: 'var(--font-size-xs)' }}>
                        {cat.description || '—'}
                      </td>
                      <td>
                        <span className="status-badge status-neutral" title={`${prodCount} active products in this category`}>
                          <Package size={12} />
                          {prodCount} products
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handleToggleStatus(cat)}
                          title="Click to toggle status"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          <StatusBadge status={cat.status} />
                        </button>
                      </td>
                      <td className="table-cell-muted">{cat.createdAt}</td>
                      <td className="table-col-actions">
                        <div className="table-actions">
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setViewingCategory(cat)}
                            title="View Details"
                            aria-label="View category details"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => handleOpenEdit(cat)}
                            title="Edit Category"
                            aria-label="Edit category"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setDeleteConfirmId(cat.id)}
                            title="Delete Category"
                            style={{ color: 'var(--color-error)' }}
                            aria-label="Delete category"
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

      {/* Add / Edit Category Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingCategory ? 'Edit Category' : 'Create New Category'}
        size="md"
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setIsFormOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              id="category-submit-btn"
            >
              {editingCategory ? 'Save Changes' : 'Create Category'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="category-form">
          {formError && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--space-md)' }}>
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label form-label-required">Category Name</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Travel & Duffel"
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
            <span className="form-helper">Controls the customer-facing category URL path.</span>
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              placeholder="Describe this handbag category for customers and SEO..."
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              rows={3}
            />
          </div>

          {/* Category Image Upload / Preview */}
          <div className="form-group">
            <label className="form-label">Category Image / Banner</label>
            <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
              {(previewUrl || formData.image) ? (
                <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                  <img
                    src={previewUrl || formData.image}
                    alt="Category Preview"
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
                  <Upload size={22} style={{ color: 'var(--color-warm-accent)', margin: '0 auto 6px' }} />
                  <div style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'var(--font-weight-semibold)' }}>
                    Click to select category image
                  </div>
                  <div className="form-helper">PNG, JPG, or WebP up to 5MB (Uploads via Cloudinary)</div>
                </label>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Publication Status</label>
            <select
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="active">Active (Visible in Store)</option>
              <option value="inactive">Inactive (Hidden from Catalogue)</option>
            </select>
          </div>
        </form>
      </Modal>

      {/* View Category Details Modal */}
      <Modal
        isOpen={!!viewingCategory}
        onClose={() => setViewingCategory(null)}
        title="Category Details"
        size="md"
        footer={
          <button className="btn btn-secondary" onClick={() => setViewingCategory(null)}>
            Close
          </button>
        }
      >
        {viewingCategory && (
          <div>
            {viewingCategory.image && (
              <img
                src={viewingCategory.image}
                alt={viewingCategory.name}
                style={{
                  width: '100%',
                  height: 180,
                  objectFit: 'cover',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: 'var(--space-md)',
                }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-sm)' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-xl)' }}>
                {viewingCategory.name}
              </h3>
              <StatusBadge status={viewingCategory.status} />
            </div>

            <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-md)', fontSize: 'var(--font-size-sm)' }}>
              {viewingCategory.description || 'No description provided.'}
            </p>

            <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)', fontSize: 'var(--font-size-xs)' }}>
                <div><strong>Category ID:</strong> {viewingCategory.id}</div>
                <div><strong>URL Slug:</strong> /{viewingCategory.slug}</div>
                <div><strong>Products in Category:</strong> {getCategoryProductCount(viewingCategory.id)}</div>
                <div><strong>Created On:</strong> {viewingCategory.createdAt}</div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Category?"
        description="Are you sure you want to delete this category? If it contains products, the system will prevent deletion to avoid orphaning records."
        confirmLabel="Yes, Delete Category"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
