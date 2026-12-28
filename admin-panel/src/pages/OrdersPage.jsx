import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShoppingCart,
  Search,
  Filter,
  Eye,
  CheckCircle,
  Truck,
  RotateCcw,
  Clock,
  XCircle,
  AlertCircle,
  Package,
  FileText,
  MapPin,
  CreditCard,
  User,
  Phone,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import { formatINR, formatDate } from '../utils/helpers';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function OrdersPage() {
  const { orders, updateOrderStatus, updateOrderShipping, handleReturnRequest, refreshOrders } = useData();
  const { addToast } = useAdmin();
  const [searchParams] = useSearchParams();

  // Search & Filter
  const [search, setSearch] = useState('');
  const paramStatus = searchParams.get('status');
  const [prevParamStatus, setPrevParamStatus] = useState(paramStatus);
  const [statusFilter, setStatusFilter] = useState(() => paramStatus || 'all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (paramStatus !== prevParamStatus) {
    setPrevParamStatus(paramStatus);
    if (paramStatus) setStatusFilter(paramStatus);
  }

  // Modal / Drawer state
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Status Change Confirmation
  const [pendingStatusChange, setPendingStatusChange] = useState(null); // { orderId, newStatus }

  // Shipping & Tracking State inside Details Modal
  const [isEditingShipping, setIsEditingShipping] = useState(false);
  const [trackingInput, setTrackingInput] = useState('');
  const [notesInput, setNotesInput] = useState('');

  // Return request decision state
  const [returnDecision, setReturnDecision] = useState(null); // { decision: 'approved'|'rejected', notes: '' }

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshOrders();
    setIsRefreshing(false);
    addToast('Order list refreshed from backend.', 'info');
  };

  // Filtered orders
  const filteredOrders = useMemo(() => {
    const list = orders.filter((o) => {
      const orderNum = (o.orderNumber || o.id || '').toLowerCase();
      const custName = (o.customerName || '').toLowerCase();
      const custEmail = (o.customerEmail || '').toLowerCase();
      const searchClean = search.trim().toLowerCase();

      const matchesSearch =
        !searchClean ||
        orderNum.includes(searchClean) ||
        custName.includes(searchClean) ||
        custEmail.includes(searchClean) ||
        o.items?.some(
          (i) =>
            (i.productName || i.name || '').toLowerCase().includes(searchClean) ||
            (i.sku || '').toLowerCase().includes(searchClean)
        );

      const sNorm = (o.orderStatus || o.status || '').toLowerCase();
      const matchesStatus =
        statusFilter === 'all' ||
        sNorm === statusFilter.toLowerCase() ||
        (statusFilter === 'pending' && (sNorm === 'placed' || sNorm === 'pending')) ||
        (statusFilter === 'processing' && (sNorm === 'confirmed' || sNorm === 'processing'));

      const pNorm = (o.paymentStatus || '').toLowerCase();
      const matchesPayment =
        paymentFilter === 'all' ||
        pNorm === paymentFilter.toLowerCase() ||
        (paymentFilter === 'pending' && pNorm.includes('pending'));

      return matchesSearch && matchesStatus && matchesPayment;
    });

    return [...list].sort(
      (a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt)
    );
  }, [orders, search, statusFilter, paymentFilter]);

  // Open Details Modal
  const handleOpenDetails = (order) => {
    setSelectedOrder(order);
    setTrackingInput(order.trackingNumber || '');
    setNotesInput(order.shippingNotes || '');
    setIsEditingShipping(false);
    setReturnDecision(null);
  };

  // Confirm Status Update (persists to backend database)
  const handleConfirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    const { orderId, newStatus } = pendingStatusChange;

    const res = await updateOrderStatus(orderId, newStatus);
    if (res.success) {
      addToast(`Order ${orderId} updated to "${newStatus}".`, 'success');
      if (selectedOrder && (selectedOrder.id === orderId || selectedOrder.orderNumber === orderId)) {
        setSelectedOrder((prev) => ({ ...prev, orderStatus: newStatus, status: newStatus }));
      }
    } else {
      addToast(res.error || 'Failed to update order.', 'error');
    }
    setPendingStatusChange(null);
  };

  // Save Tracking & Shipping Notes (persists to backend database)
  const handleSaveShipping = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const res = await updateOrderShipping(selectedOrder.id, {
      trackingNumber: trackingInput.trim(),
      shippingNotes: notesInput.trim(),
    });

    if (res.success) {
      setSelectedOrder((prev) => ({
        ...prev,
        trackingNumber: trackingInput.trim(),
        shippingNotes: notesInput.trim(),
      }));
      setIsEditingShipping(false);
      addToast('Shipping details and tracking number updated.', 'success');
    } else {
      addToast(res.error || 'Failed to update shipping.', 'error');
    }
  };

  // Process Return Request
  const handleResolveReturn = (decision) => {
    if (!selectedOrder) return;

    handleReturnRequest(selectedOrder.id, decision, 'Reviewed and verified by fulfillment admin.');
    setSelectedOrder((prev) => ({
      ...prev,
      returnRequest: {
        ...prev.returnRequest,
        status: decision,
      },
      orderStatus: decision === 'approved' ? 'refunded' : prev.orderStatus,
    }));
    addToast(`Return request ${decision === 'approved' ? 'approved' : 'rejected'}.`, 'info');
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Order Management</h1>
          <p className="page-subtitle">
            Track customer sales, inspect variant purchase snapshots, and manage fulfillment lifecycles.
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="management-toolbar">
        <div className="management-filters">
          <div className="search-bar-wrapper" style={{ minWidth: 260 }}>
            <Search size={15} className="search-bar-icon" />
            <input
              type="text"
              className="search-bar-input"
              placeholder="Search order #, customer, email, or SKU…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="order-search-input"
            />
          </div>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            id="order-status-filter"
          >
            <option value="all">All Order Statuses</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>

          <select
            className="filter-select"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            id="order-payment-filter"
          >
            <option value="all">All Payment Statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Payment Pending</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Fetch latest customer orders from backend database"
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={13} style={{ animation: isRefreshing ? 'spin 0.8s linear infinite' : 'none' }} />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <div className="table-cell-muted">
            Showing <strong>{filteredOrders.length}</strong> of{' '}
            <strong>{orders.length}</strong> customer orders
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="admin-card">
        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title={orders.length === 0 ? "No customer orders yet" : "No orders found"}
            description={
              orders.length === 0
                ? "When customers place orders on the website, they will appear here in real time."
                : "No customer orders match your current filter selection."
            }
            action={
              (search || statusFilter !== 'all' || paymentFilter !== 'all') ? (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setPaymentFilter('all');
                  }}
                >
                  Clear Filters
                </button>
              ) : null
            }
          />
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table" id="orders-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Date & Time</th>
                  <th>Purchased Items</th>
                  <th>Total Amount</th>
                  <th>Payment</th>
                  <th>Order Status</th>
                  <th>Tracking</th>
                  <th className="table-col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const itemCount = order.items?.reduce((sum, i) => sum + i.quantity, 0) || 0;
                  return (
                    <tr key={order.id}>
                      <td>
                        <span className="table-cell-bold" style={{ color: 'var(--color-primary-chocolate)' }}>
                          {order.orderNumber}
                        </span>
                        {order.returnRequest && (
                          <div>
                            <span
                              className="status-badge status-warning"
                              style={{ fontSize: '10px', marginTop: '3px' }}
                              title="Customer requested return/exchange"
                            >
                              <RotateCcw size={10} /> Return Req
                            </span>
                          </div>
                        )}
                      </td>
                      <td>
                        <div>
                          <span className="table-cell-bold">{order.customerName}</span>
                          <div className="table-cell-muted">{order.customerEmail}</div>
                        </div>
                      </td>
                      <td className="table-cell-muted">{formatDate(order.date)}</td>
                      <td>
                        <div style={{ fontSize: 'var(--font-size-xs)' }}>
                          <strong>{itemCount} item{itemCount > 1 ? 's' : ''}</strong>
                          <div className="table-cell-muted" style={{ maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {order.items?.map((i) => i.productName).join(', ')}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="table-cell-bold">{formatINR(order.total)}</span>
                      </td>
                      <td>
                        <StatusBadge
                          status={order.paymentStatus === 'paid' ? 'active' : order.paymentStatus === 'refunded' ? 'refunded' : 'pending'}
                        />
                        <div className="table-cell-muted" style={{ fontSize: '10px', marginTop: '2px' }}>
                          {order.paymentMethod}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={order.orderStatus} />
                      </td>
                      <td>
                        {order.trackingNumber ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: 'var(--font-size-xs)' }}>
                            <Truck size={12} style={{ color: 'var(--color-warm-accent)' }} />
                            <code>{order.trackingNumber}</code>
                          </div>
                        ) : (
                          <span className="table-cell-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="table-col-actions">
                        <div className="table-actions">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleOpenDetails(order)}
                            title="Inspect Order Details"
                          >
                            <Eye size={13} />
                            View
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

      {/* Comprehensive Order Details Modal */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order Details: ${selectedOrder.orderNumber}` : 'Order Details'}
        size="lg"
        footer={
          <button className="btn btn-secondary" onClick={() => setSelectedOrder(null)}>
            Close
          </button>
        }
      >
        {selectedOrder && (
          <div style={{ maxHeight: '74vh', overflowY: 'auto', paddingRight: '4px' }}>
            {/* Top Status Bar with Transition Controls */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: 'var(--space-md)',
                backgroundColor: 'var(--color-cream-surface)',
                borderRadius: 'var(--radius-sm)',
                marginBottom: 'var(--space-lg)',
                gap: 'var(--space-md)',
              }}
            >
              <div>
                <span className="table-cell-muted" style={{ fontSize: 'var(--font-size-xs)' }}>
                  CURRENT STATUS:
                </span>
                <div style={{ marginTop: '2px' }}>
                  <StatusBadge status={selectedOrder.orderStatus} />
                </div>
              </div>

              {/* Status Update Transition Control */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
                <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'bold' }}>
                  Update Status:
                </span>
                <select
                  className="form-select"
                  style={{ width: 'auto', height: 32, padding: '0 24px 0 8px', fontSize: '12px' }}
                  value={selectedOrder.orderStatus}
                  onChange={(e) =>
                    setPendingStatusChange({
                      orderId: selectedOrder.id,
                      newStatus: e.target.value,
                    })
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>

            {/* Return Request Review Banner (if applicable) */}
            {selectedOrder.returnRequest && (
              <div
                className="alert alert-warning"
                style={{ marginBottom: 'var(--space-lg)', flexDirection: 'column', alignItems: 'stretch' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold' }}>
                  <RotateCcw size={16} />
                  <span>Customer Return / Exchange Request</span>
                  <span className="status-badge status-warning" style={{ marginLeft: 'auto' }}>
                    {selectedOrder.returnRequest.status}
                  </span>
                </div>
                <div style={{ marginTop: '6px', fontSize: 'var(--font-size-xs)' }}>
                  <strong>Reason stated:</strong> "{selectedOrder.returnRequest.reason}"
                </div>
                {selectedOrder.returnRequest.status === 'review_pending' && (
                  <div style={{ display: 'flex', gap: 'var(--space-xs)', marginTop: 'var(--space-sm)' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleResolveReturn('approved')}
                    >
                      <CheckCircle size={13} /> Approve Return & Refund
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleResolveReturn('rejected')}
                    >
                      <XCircle size={13} /> Reject Request
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Customer & Shipping 2-Col Grid */}
            <div className="order-detail-grid">
              {/* Customer Profile Block */}
              <div className="order-info-block">
                <h4>Customer & Payment</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--font-size-sm)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <User size={14} style={{ color: 'var(--color-warm-accent)' }} />
                    <strong>{selectedOrder.customerName}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Mail size={14} style={{ color: 'var(--color-text-muted)' }} />
                    <span>{selectedOrder.customerEmail}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Phone size={14} style={{ color: 'var(--color-text-muted)' }} />
                    <span>{selectedOrder.customerPhone || '—'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                    <CreditCard size={14} style={{ color: 'var(--color-warm-accent)' }} />
                    <span>Method: {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})</span>
                  </div>
                </div>
              </div>

              {/* Delivery Address Block */}
              <div className="order-info-block">
                <h4>Shipping Address</h4>
                <div style={{ fontSize: 'var(--font-size-sm)', lineHeight: 1.4 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                    <MapPin size={14} style={{ color: 'var(--color-warm-accent)', marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div>{selectedOrder.shippingAddress?.fullName || selectedOrder.customerName}</div>
                      <div>{selectedOrder.shippingAddress?.street}</div>
                      <div>
                        {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state} — {selectedOrder.shippingAddress?.pincode}
                      </div>
                      <div className="table-cell-muted">Phone: {selectedOrder.shippingAddress?.phone || selectedOrder.customerPhone}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tracking Number & Shipping Notes Block */}
            <div className="order-info-block" style={{ marginBottom: 'var(--space-lg)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4>Fulfillment & Courier Details</h4>
                {!isEditingShipping && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setIsEditingShipping(true)}
                    style={{ fontSize: '11px' }}
                  >
                    Edit Tracking
                  </button>
                )}
              </div>

              {isEditingShipping ? (
                <form onSubmit={handleSaveShipping} style={{ marginTop: '8px' }}>
                  <div className="form-grid-2">
                    <div className="form-group" style={{ marginBottom: 8 }}>
                      <label className="form-label">Tracking Number / AWB</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. BLUEDART-8829103"
                        value={trackingInput}
                        onChange={(e) => setTrackingInput(e.target.value)}
                      />
                    </div>
                    <div className="form-group" style={{ marginBottom: 8 }}>
                      <label className="form-label">Fulfillment / Delivery Notes</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Security desk dispatch instructions"
                        value={notesInput}
                        onChange={(e) => setNotesInput(e.target.value)}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="submit" className="btn btn-primary btn-sm">
                      Save Details
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setIsEditingShipping(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 'var(--space-md)', fontSize: 'var(--font-size-xs)', marginTop: '4px' }}>
                  <div>
                    <strong>Tracking AWB:</strong>{' '}
                    {selectedOrder.trackingNumber ? (
                      <code>{selectedOrder.trackingNumber}</code>
                    ) : (
                      <span className="table-cell-muted">No tracking number assigned</span>
                    )}
                  </div>
                  <div>
                    <strong>Shipping Notes:</strong>{' '}
                    <span>{selectedOrder.shippingNotes || 'None'}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Purchased Items Snapshot Table (CRITICAL: Preserves purchase-time prices) */}
            <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--font-size-base)', marginBottom: 'var(--space-xs)' }}>
              Purchased Items Snapshot ({selectedOrder.items?.length || 0})
            </h4>
            <div className="admin-table-wrapper">
              <table className="order-items-table">
                <thead>
                  <tr>
                    <th>Item & Variant Details</th>
                    <th>SKU</th>
                    <th>Purchase Price</th>
                    <th>Qty</th>
                    <th style={{ textAlign: 'right' }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items?.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {item.image && (
                            <img
                              src={item.image}
                              alt=""
                              style={{ width: 40, height: 40, borderRadius: '4px', objectFit: 'cover', border: '1px solid var(--color-border)' }}
                            />
                          )}
                          <div>
                            <strong>{item.productName}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                              <span className="color-swatch" style={{ backgroundColor: item.colorCode || '#888', width: 9, height: 9 }} />
                              <span>{item.colorName}</span>
                              {item.styleName && <span>• {item.styleName}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td><code>{item.sku}</code></td>
                      <td>{formatINR(item.purchasePrice)}</td>
                      <td><strong>{item.quantity}</strong></td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>
                        {formatINR(item.purchasePrice * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Summary */}
            <div className="order-financial-summary">
              <div className="financial-row">
                <span>Items Subtotal:</span>
                <span>{formatINR(selectedOrder.subtotal)}</span>
              </div>
              {selectedOrder.discount > 0 && (
                <div className="financial-row" style={{ color: 'var(--color-success)' }}>
                  <span>Promotional Discount:</span>
                  <span>-{formatINR(selectedOrder.discount)}</span>
                </div>
              )}
              <div className="financial-row">
                <span>Express Delivery:</span>
                <span>{selectedOrder.shippingFee === 0 ? 'FREE' : formatINR(selectedOrder.shippingFee)}</span>
              </div>
              <div className="financial-row financial-total">
                <span>Grand Total:</span>
                <span>{formatINR(selectedOrder.total)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmation Dialog for Order Status Transitions */}
      <ConfirmDialog
        isOpen={!!pendingStatusChange}
        title="Confirm Order Status Transition?"
        description={`Are you sure you want to change order ${pendingStatusChange?.orderId} to status "${pendingStatusChange?.newStatus}"?`}
        confirmLabel="Update Status"
        cancelLabel="Cancel"
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setPendingStatusChange(null)}
      />
    </div>
  );
}
