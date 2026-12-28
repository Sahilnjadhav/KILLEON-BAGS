import { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Mail,
  Phone,
  MapPin,
  Calendar,
  ShoppingBag,
  DollarSign,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import { formatINR, formatDate, getInitials } from '../utils/helpers';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function CustomersPage() {
  const {
    customers,
    orders,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    getCustomerOrders,
    getCustomerStats,
  } = useData();
  const { addToast } = useAdmin();

  // Search & Filter
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [viewingCustomer, setViewingCustomer] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    status: 'active',
    street: '',
    city: '',
    state: '',
    pincode: '',
    notes: '',
  });
  const [formError, setFormError] = useState('');

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    return customers.filter((cust) => {
      const matchesSearch =
        cust.name.toLowerCase().includes(search.toLowerCase()) ||
        cust.email.toLowerCase().includes(search.toLowerCase()) ||
        (cust.phone && cust.phone.includes(search)) ||
        (cust.address?.city && cust.address.city.toLowerCase().includes(search.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || cust.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [customers, search, statusFilter]);

  // Open Create Form
  const handleOpenCreate = () => {
    setEditingCustomer(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      status: 'active',
      street: '',
      city: '',
      state: '',
      pincode: '',
      notes: '',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Edit Form
  const handleOpenEdit = (customer) => {
    setEditingCustomer(customer);
    setFormData({
      name: customer.name,
      email: customer.email,
      phone: customer.phone || '',
      status: customer.status || 'active',
      street: customer.address?.street || '',
      city: customer.address?.city || '',
      state: customer.address?.state || '',
      pincode: customer.address?.pincode || '',
      notes: customer.notes || '',
    });
    setFormError('');
    setIsFormOpen(true);
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.name.trim() || !formData.email.trim()) {
      setFormError('Customer name and email are required.');
      return;
    }

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      status: formData.status,
      notes: formData.notes.trim(),
      address: {
        fullName: formData.name.trim(),
        phone: formData.phone.trim(),
        street: formData.street.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
      },
    };

    if (editingCustomer) {
      const res = await updateCustomer(editingCustomer.id, payload);
      if (!res.success) {
        setFormError(res.error);
        return;
      }
      addToast(`Customer "${formData.name}" profile updated.`, 'success');
    } else {
      const res = await addCustomer(payload);
      if (!res.success) {
        setFormError(res.error);
        return;
      }
      addToast(`Customer "${formData.name}" registered successfully.`, 'success');
    }

    setIsFormOpen(false);
  };

  // Delete Action
  const handleDelete = async () => {
    if (!deleteConfirmId) return;

    const res = await deleteCustomer(deleteConfirmId);
    if (!res.success) {
      addToast(res.error, 'error', 5000);
    } else {
      addToast('Customer record removed.', 'success');
    }
    setDeleteConfirmId(null);
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer Management</h1>
          <p className="page-subtitle">
            Manage patrons, inspect lifetime order values, review purchase histories and verify contact addresses.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleOpenCreate}
          id="btn-add-customer"
        >
          <Plus size={16} />
          Add Customer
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
              placeholder="Search by name, email, phone, or city…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="customer-search-input"
            />
          </div>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            id="customer-status-filter"
          >
            <option value="all">All Customer Accounts</option>
            <option value="active">Active Members</option>
            <option value="inactive">Inactive</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>

        <div className="table-cell-muted">
          Showing <strong>{filteredCustomers.length}</strong> of{' '}
          <strong>{customers.length}</strong> registered customers
        </div>
      </div>

      {/* Customer Table */}
      <div className="admin-card">
        {filteredCustomers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            description="No customer records match your active search or filter selection."
            action={
              (search || statusFilter !== 'all') && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </button>
              )
            }
          />
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table" id="customers-table">
              <thead>
                <tr>
                  <th>Customer Profile</th>
                  <th>Contact Info</th>
                  <th>Location</th>
                  <th>Orders Count</th>
                  <th>Total Lifetime Spend</th>
                  <th>Member Since</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((cust) => {
                  const stats = getCustomerStats(cust.id);
                  return (
                    <tr key={cust.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 'var(--radius-full)',
                              backgroundColor: 'var(--color-warm-accent)',
                              color: 'var(--color-white)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 'bold',
                              fontSize: 'var(--font-size-xs)',
                              flexShrink: 0,
                            }}
                          >
                            {getInitials(cust.name)}
                          </div>
                          <div>
                            <span className="table-cell-bold">{cust.name}</span>
                            <div className="table-cell-muted">ID: {cust.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: 'var(--font-size-xs)' }}>
                          <div>{cust.email}</div>
                          <div className="table-cell-muted">{cust.phone || '—'}</div>
                        </div>
                      </td>
                      <td>
                        <span className="table-cell-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                          {cust.address?.city ? `${cust.address.city}, ${cust.address.state || ''}` : 'Unspecified'}
                        </span>
                      </td>
                      <td>
                        <span className="status-badge status-neutral">
                          <ShoppingBag size={11} />
                          {stats.orderCount} order{stats.orderCount !== 1 ? 's' : ''}
                        </span>
                      </td>
                      <td>
                        <span className="table-cell-bold">
                          {formatINR(stats.totalSpent)}
                        </span>
                      </td>
                      <td className="table-cell-muted">{formatDate(cust.joinedAt)}</td>
                      <td>
                        <StatusBadge status={cust.status || 'active'} />
                      </td>
                      <td>
                        <div className="table-actions" style={{ justifyContent: 'flex-end' }}>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setViewingCustomer(cust)}
                            title="Inspect Customer History"
                          >
                            <Eye size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => handleOpenEdit(cust)}
                            title="Edit Profile"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => setDeleteConfirmId(cust.id)}
                            title="Delete Customer"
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

      {/* Add / Edit Customer Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingCustomer ? `Edit Customer: ${editingCustomer.name}` : 'Register New Customer'}
        size="md"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsFormOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleSubmit} id="customer-submit-btn">
              {editingCustomer ? 'Save Profile' : 'Register Customer'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          {formError && (
            <div className="alert alert-error" style={{ marginBottom: 'var(--space-md)' }}>
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label form-label-required">Full Name</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Customer Name"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label form-label-required">Email Address</label>
              <input
                type="email"
                className="form-input"
                placeholder="customer@example.com"
                value={formData.email}
                onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                className="form-input"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Delivery Street Address</label>
            <input
              type="text"
              className="form-input"
              placeholder="Flat / House #, Street, Locality"
              value={formData.street}
              onChange={(e) => setFormData((prev) => ({ ...prev, street: e.target.value }))}
            />
          </div>

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">City</label>
              <input
                type="text"
                className="form-input"
                placeholder="Mumbai"
                value={formData.city}
                onChange={(e) => setFormData((prev) => ({ ...prev, city: e.target.value }))}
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
                placeholder="400050"
                value={formData.pincode}
                onChange={(e) => setFormData((prev) => ({ ...prev, pincode: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Account Status</label>
            <select
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
            >
              <option value="active">Active (Permitted to Purchase)</option>
              <option value="inactive">Inactive</option>
              <option value="blocked">Blocked (Restricted)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Admin Notes & Preferences</label>
            <textarea
              className="form-textarea"
              placeholder="VIP notes, preferred bag leather or hardware preferences..."
              value={formData.notes}
              onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
              rows={2}
            />
          </div>
        </form>
      </Modal>

      {/* Customer Profile & Order History Modal (Safe view: zero credentials exposed) */}
      <Modal
        isOpen={!!viewingCustomer}
        onClose={() => setViewingCustomer(null)}
        title="Customer Profile & Order History"
        size="lg"
        footer={
          <button className="btn btn-secondary" onClick={() => setViewingCustomer(null)}>
            Close
          </button>
        }
      >
        {viewingCustomer && (() => {
          const stats = getCustomerStats(viewingCustomer.id);
          const customerOrders = getCustomerOrders(viewingCustomer.id);

          return (
            <div>
              {/* Header Profile Badge */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-md)',
                  padding: 'var(--space-md)',
                  backgroundColor: 'var(--color-cream-surface)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: 'var(--space-lg)',
                }}
              >
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: 'var(--color-primary-chocolate)',
                    color: 'var(--color-white)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-heading)',
                    fontSize: 'var(--font-size-lg)',
                    fontWeight: 'bold',
                  }}
                >
                  {getInitials(viewingCustomer.name)}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-xl)' }}>
                      {viewingCustomer.name}
                    </h3>
                    <StatusBadge status={viewingCustomer.status} />
                  </div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                    {viewingCustomer.email} • {viewingCustomer.phone || 'No phone recorded'} • Member since {formatDate(viewingCustomer.joinedAt)}
                  </div>
                </div>
              </div>

              {/* Stats 2-Card Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)', marginBottom: 'var(--space-lg)' }}>
                <div style={{ background: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: 'var(--space-md)' }}>
                  <div className="table-cell-muted" style={{ fontSize: 'var(--font-size-xs)', textTransform: 'uppercase' }}>
                    Total Lifetime Spend
                  </div>
                  <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'bold', color: 'var(--color-primary-chocolate)', marginTop: 4 }}>
                    {formatINR(stats.totalSpent)}
                  </div>
                </div>

                <div style={{ background: 'var(--color-white)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-sm)', padding: 'var(--space-md)' }}>
                  <div className="table-cell-muted" style={{ fontSize: 'var(--font-size-xs)', textTransform: 'uppercase' }}>
                    Orders Count
                  </div>
                  <div style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 'bold', color: 'var(--color-primary-chocolate)', marginTop: 4 }}>
                    {stats.orderCount}
                  </div>
                </div>
              </div>

              {/* Address & Notes */}
              <div style={{ background: 'var(--color-cream-surface)', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-lg)', fontSize: 'var(--font-size-xs)' }}>
                <div style={{ marginBottom: 6 }}>
                  <strong>Registered Shipping Address:</strong>{' '}
                  {viewingCustomer.address?.street ? (
                    <span>
                      {viewingCustomer.address.street}, {viewingCustomer.address.city}, {viewingCustomer.address.state} — {viewingCustomer.address.pincode}
                    </span>
                  ) : (
                    <span className="table-cell-muted">No full address provided.</span>
                  )}
                </div>
                {viewingCustomer.notes && (
                  <div>
                    <strong>Patron Notes:</strong> {viewingCustomer.notes}
                  </div>
                )}
              </div>

              {/* Order History Table */}
              <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-base)', marginBottom: 'var(--space-xs)' }}>
                Order History ({customerOrders.length})
              </h4>
              {customerOrders.length === 0 ? (
                <div className="table-cell-muted" style={{ padding: 'var(--space-md) 0' }}>
                  No orders recorded for this customer yet.
                </div>
              ) : (
                <div className="admin-table-wrapper">
                  <table className="admin-table" style={{ fontSize: 'var(--font-size-xs)' }}>
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Date</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Payment</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customerOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td><strong>{ord.orderNumber}</strong></td>
                          <td>{formatDate(ord.date)}</td>
                          <td>{ord.items?.map((i) => `${i.productName} (${i.colorName})`).join(', ')}</td>
                          <td><strong>{formatINR(ord.total)}</strong></td>
                          <td>{ord.paymentStatus}</td>
                          <td><StatusBadge status={ord.orderStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete Customer Account?"
        description="Are you sure you want to remove this customer record? Customers with recorded orders cannot be deleted to preserve financial audit consistency."
        confirmLabel="Yes, Delete Customer"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
