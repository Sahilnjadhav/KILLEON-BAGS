import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Warehouse,
  Search,
  Filter,
  ArrowUpDown,
  Plus,
  Minus,
  RotateCcw,
  AlertTriangle,
  CheckCircle,
  XCircle,
  History,
  TrendingDown,
  DollarSign,
  Package,
  Layers,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import { formatINR, formatDate, getInventoryItemImage } from '../utils/helpers';
import Modal from '../components/common/Modal';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ProductThumbnail from '../components/common/ProductThumbnail';

export default function InventoryPage() {
  const { products, categories, inventoryLogs, adjustInventory, getCategoryName } = useData();
  const { addToast } = useAdmin();
  const [searchParams] = useSearchParams();

  // Active View Tab: 'inventory' | 'history'
  const [activeTab, setActiveTab] = useState('inventory');

  // Filters
  const paramSearch = searchParams.get('search');
  const paramLevel = searchParams.get('level');
  const [prevUrlKey, setPrevUrlKey] = useState(`${paramSearch ?? ''}|${paramLevel ?? ''}`);
  const [search, setSearch] = useState(() => paramSearch || '');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [stockLevelFilter, setStockLevelFilter] = useState(() => {
    if (paramLevel === 'low-stock') return 'alerts';
    return paramLevel || 'all';
  }); // 'all' | 'alerts' | 'in-stock' | 'low-stock' | 'out-of-stock'

  const currentUrlKey = `${paramSearch ?? ''}|${paramLevel ?? ''}`;
  if (currentUrlKey !== prevUrlKey) {
    setPrevUrlKey(currentUrlKey);
    if (paramSearch !== null) {
      setSearch(paramSearch);
      setActiveTab('inventory');
    }
    if (paramLevel) {
      setStockLevelFilter(paramLevel === 'low-stock' ? 'alerts' : paramLevel);
      setActiveTab('inventory');
    }
  }

  // Stock Adjustment Modal
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState(null); // { product, variant }
  const [adjustType, setAdjustType] = useState('add'); // 'add' | 'subtract' | 'set'
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('Restock / Atelier Shipment');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjustError, setAdjustError] = useState('');

  // Flatten all variants (and standalone products without variants) with parent product context
  const allVariants = useMemo(() => {
    const list = [];
    products.forEach((prod) => {
      const productId = prod.id || prod._id;
      if (Array.isArray(prod.variants) && prod.variants.length > 0) {
        prod.variants.forEach((v, idx) => {
          list.push({
            productId,
            productName: prod.name,
            categoryId: prod.categoryId,
            basePrice: prod.basePrice,
            productImage: getInventoryItemImage(prod, v),
            variantId: v.id || `${productId}-var-${idx}`,
            sku: v.sku || prod.baseSku || prod.sku || 'N/A',
            colorName: v.colorName || v.name || 'Default',
            colorCode: v.colorCode || '#3D2314',
            styleName: v.styleName || '',
            price: v.price || prod.basePrice,
            stock: Number(v.stock) || 0,
            status: v.status || prod.status || 'active',
          });
        });
      } else {
        list.push({
          productId,
          productName: prod.name,
          categoryId: prod.categoryId,
          basePrice: prod.basePrice,
          productImage: getInventoryItemImage(prod),
          variantId: productId,
          sku: prod.sku || prod.baseSku || 'N/A',
          colorName: 'Standard',
          colorCode: '#3D2314',
          styleName: 'Default Edition',
          price: prod.basePrice || prod.price || 0,
          stock: Number(prod.stockQuantity) || 0,
          status: prod.status || 'active',
        });
      }
    });
    return list;
  }, [products]);

  // Inventory Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalVariants = allVariants.length;
    const totalUnits = allVariants.reduce((sum, v) => sum + v.stock, 0);
    const lowStockCount = allVariants.filter((v) => v.stock > 0 && v.stock < 3).length;
    const outOfStockCount = allVariants.filter((v) => v.stock === 0).length;
    const inStockCount = allVariants.filter((v) => v.stock >= 3).length;
    const totalValuation = allVariants.reduce((sum, v) => sum + v.stock * v.price, 0);

    return {
      totalVariants,
      totalUnits,
      lowStockCount,
      outOfStockCount,
      inStockCount,
      totalValuation,
    };
  }, [allVariants]);

  // Filtered variants
  const filteredVariants = useMemo(() => {
    return allVariants.filter((item) => {
      const matchesSearch =
        item.productName.toLowerCase().includes(search.toLowerCase()) ||
        item.sku.toLowerCase().includes(search.toLowerCase()) ||
        item.colorName?.toLowerCase().includes(search.toLowerCase());

      const matchesCategory = categoryFilter === 'all' || item.categoryId === categoryFilter;

      let matchesLevel = true;
      if (stockLevelFilter === 'alerts') matchesLevel = item.stock < 3;
      else if (stockLevelFilter === 'in-stock') matchesLevel = item.stock >= 3;
      else if (stockLevelFilter === 'low-stock') matchesLevel = item.stock > 0 && item.stock < 3;
      else if (stockLevelFilter === 'out-of-stock') matchesLevel = item.stock === 0;

      return matchesSearch && matchesCategory && matchesLevel;
    });
  }, [allVariants, search, categoryFilter, stockLevelFilter]);

  // Open Adjustment Modal
  const handleOpenAdjust = (item) => {
    setAdjustTarget(item);
    setAdjustType('add');
    setAdjustQty('5');
    setAdjustReason('Restock / Atelier Shipment');
    setAdjustNotes('');
    setAdjustError('');
    setIsAdjustModalOpen(true);
  };

  // Submit Stock Adjustment
  const handlePerformAdjustment = async (e) => {
    e.preventDefault();
    setAdjustError('');

    const qty = parseInt(adjustQty, 10);
    if (isNaN(qty) || qty < 0) {
      setAdjustError('Please provide a valid non-negative quantity.');
      return;
    }

    if (adjustType === 'subtract' && adjustTarget.stock - qty < 0) {
      setAdjustError(`Cannot deduct ${qty} units. Current variant stock is only ${adjustTarget.stock}.`);
      return;
    }

    const res = await adjustInventory({
      productId: adjustTarget.productId,
      variantId: adjustTarget.variantId,
      type: adjustType,
      quantity: qty,
      reason: adjustReason,
      notes: adjustNotes,
    });

    if (!res.success) {
      setAdjustError(res.error);
      return;
    }

    addToast(
      `Stock updated for ${adjustTarget.sku}. New stock: ${res.newStock} units.`,
      'success'
    );
    setIsAdjustModalOpen(false);
  };

  return (
    <div className="management-page">
      {/* Page Title & Breadcrumb Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory & Stock Control</h1>
          <p className="page-subtitle">
            Variant-level warehouse tracking, low-stock thresholds, and auditable inventory adjustments.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-xs)' }}>
          <button
            className={`btn ${activeTab === 'inventory' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('inventory')}
          >
            <Warehouse size={15} /> Current Stock
          </button>
          <button
            className={`btn ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={15} /> Adjustment Logs ({inventoryLogs.length})
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="stat-cards-grid">
        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">Total Units in Stock</span>
            <div className="stat-card-icon stat-card-icon-brown">
              <Package size={18} />
            </div>
          </div>
          <div className="stat-card-value">{summaryMetrics.totalUnits}</div>
          <div className="stat-card-meta">Across {summaryMetrics.totalVariants} unique SKUs</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">Low Stock Alerts</span>
            <div className="stat-card-icon stat-card-icon-yellow">
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="stat-card-value" style={{ color: 'var(--color-warning)' }}>
            {summaryMetrics.lowStockCount}
          </div>
          <div className="stat-card-meta">Critical threshold (≤ 3 units)</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">Out of Stock</span>
            <div className="stat-card-icon stat-card-icon-red">
              <XCircle size={18} />
            </div>
          </div>
          <div className="stat-card-value" style={{ color: 'var(--color-error)' }}>
            {summaryMetrics.outOfStockCount}
          </div>
          <div className="stat-card-meta">SKUs requiring urgent restocking</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-header">
            <span className="stat-card-label">Inventory Valuation</span>
            <div className="stat-card-icon stat-card-icon-green">
              <DollarSign size={18} />
            </div>
          </div>
          <div className="stat-card-value">{formatINR(summaryMetrics.totalValuation)}</div>
          <div className="stat-card-meta">At current retail selling prices</div>
        </div>
      </div>

      {activeTab === 'inventory' ? (
        <>
          {/* Toolbar */}
          <div className="management-toolbar">
            <div className="management-filters">
              <div className="search-bar-wrapper" style={{ minWidth: 260 }}>
                <Search size={15} className="search-bar-icon" />
                <input
                  type="text"
                  className="search-bar-input"
                  placeholder="Search by SKU, product, or colour…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  id="inventory-search-input"
                />
              </div>

              <select
                className="filter-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                id="inventory-category-filter"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <select
                className="filter-select"
                value={stockLevelFilter}
                onChange={(e) => setStockLevelFilter(e.target.value)}
                id="inventory-level-filter"
              >
                <option value="all">All Stock Levels</option>
                <option value="alerts">Low Stock Alerts (&lt; 3 units)</option>
                <option value="in-stock">In Stock (3+ units)</option>
                <option value="low-stock">Low Stock (1 – 2 units)</option>
                <option value="out-of-stock">Out of Stock (0 units)</option>
              </select>
            </div>

            <div className="table-cell-muted">
              Showing <strong>{filteredVariants.length}</strong> of{' '}
              <strong>{allVariants.length}</strong> variant SKUs
            </div>
          </div>

          {/* Inventory Table */}
          <div className="admin-card">
            {filteredVariants.length === 0 ? (
              <EmptyState
                icon={Warehouse}
                title="No inventory records found"
                description="Try resetting your search query or stock level filter."
                action={
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setSearch('');
                      setCategoryFilter('all');
                      setStockLevelFilter('all');
                    }}
                  >
                    Clear Filters
                  </button>
                }
              />
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table" id="inventory-table">
                  <thead>
                    <tr>
                      <th>Product & Variant</th>
                      <th>Category</th>
                      <th>Exact SKU</th>
                      <th>Unit Price</th>
                      <th>Stock Level</th>
                      <th>Status Indicator</th>
                      <th style={{ textAlign: 'right' }}>Stock Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVariants.map((item) => {
                      let levelClass = 'stock-in';
                      let levelLabel = 'In Stock';
                      if (item.stock === 0) {
                        levelClass = 'stock-out';
                        levelLabel = 'Out of Stock';
                      } else if (item.stock <= 3) {
                        levelClass = 'stock-low';
                        levelLabel = 'Low Stock';
                      }

                      return (
                        <tr key={item.variantId}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <ProductThumbnail
                                src={item.productImage}
                                alt={item.productName}
                                size={38}
                              />
                              <div>
                                <span className="table-cell-bold">{item.productName}</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
                                  <span className="color-swatch" style={{ backgroundColor: item.colorCode || '#666', width: 10, height: 10 }} />
                                  <span>{item.colorName}</span>
                                  {item.styleName && <span>• {item.styleName}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="table-cell-muted">{getCategoryName(item.categoryId)}</span>
                          </td>
                          <td>
                            <code style={{ fontSize: 'var(--font-size-xs)', fontWeight: 'bold' }}>
                              {item.sku}
                            </code>
                          </td>
                          <td>{formatINR(item.price)}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontSize: 'var(--font-size-base)', fontWeight: 'bold' }}>
                                {item.stock}
                              </span>
                              <span className="table-cell-muted">units</span>
                            </div>
                          </td>
                          <td>
                            <span className={`stock-pill ${levelClass}`}>
                              {levelLabel}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions" style={{ justifyContent: 'flex-end' }}>
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleOpenAdjust(item)}
                                title="Adjust Stock Quantity"
                              >
                                <ArrowUpDown size={13} />
                                Adjust Stock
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
        </>
      ) : (
        /* History / Audit Trail View */
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">Inventory Adjustment History (Audit Trail)</h2>
            <span className="table-cell-muted">Logged demo adjustments</span>
          </div>

          {inventoryLogs.length === 0 ? (
            <EmptyState
              icon={History}
              title="No adjustment logs recorded"
              description="Stock adjustments will appear here in chronological order."
            />
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table" id="inventory-logs-table">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Product & Variant</th>
                    <th>SKU</th>
                    <th>Action</th>
                    <th>Change</th>
                    <th>Before → After</th>
                    <th>Reason / Notes</th>
                    <th>Admin</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="table-cell-muted">{formatDate(log.date)}</td>
                      <td>
                        <strong>{log.productName}</strong>
                        <div className="table-cell-muted" style={{ fontSize: '11px' }}>
                          {log.variantTitle}
                        </div>
                      </td>
                      <td><code>{log.sku}</code></td>
                      <td>
                        <span className="status-badge status-neutral" style={{ textTransform: 'capitalize' }}>
                          {log.type}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{
                            fontWeight: 'bold',
                            color: log.type === 'subtract' ? 'var(--color-error)' : 'var(--color-success)',
                          }}
                        >
                          {log.type === 'subtract' ? `-${log.quantity}` : log.type === 'add' ? `+${log.quantity}` : `Set to ${log.quantity}`}
                        </span>
                      </td>
                      <td>
                        {log.previousStock} → <strong>{log.newStock}</strong>
                      </td>
                      <td style={{ maxWidth: 220, whiteSpace: 'normal', fontSize: 'var(--font-size-xs)' }}>
                        <div>{log.reason}</div>
                        {log.notes && <div className="table-cell-muted">{log.notes}</div>}
                      </td>
                      <td className="table-cell-muted">{log.admin}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        title={`Adjust Stock: ${adjustTarget?.sku}`}
        size="md"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setIsAdjustModalOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handlePerformAdjustment} id="btn-save-stock-adjustment">
              Apply Adjustment
            </button>
          </>
        }
      >
        {adjustTarget && (
          <form onSubmit={handlePerformAdjustment}>
            {adjustError && (
              <div className="alert alert-error" style={{ marginBottom: 'var(--space-md)' }}>
                <AlertCircle size={16} />
                <span>{adjustError}</span>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'var(--color-cream-surface)', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-md)' }}>
              <ProductThumbnail
                src={adjustTarget.productImage}
                alt={adjustTarget.productName}
                size={44}
              />
              <div>
                <div style={{ fontWeight: 'bold', fontSize: 'var(--font-size-sm)' }}>
                  {adjustTarget.productName}
                </div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                  Variant: {adjustTarget.colorName} • {adjustTarget.styleName || 'Standard'} • Current Stock:{' '}
                  <strong style={{ color: 'var(--color-primary-chocolate)' }}>{adjustTarget.stock} units</strong>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label form-label-required">Adjustment Method</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-xs)' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${adjustType === 'add' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setAdjustType('add')}
                >
                  <Plus size={13} /> Add (+)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${adjustType === 'subtract' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setAdjustType('subtract')}
                >
                  <Minus size={13} /> Deduct (-)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${adjustType === 'set' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setAdjustType('set')}
                >
                  Set (=)
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label form-label-required">
                {adjustType === 'set' ? 'New Exact Stock Level' : 'Quantity Units'}
              </label>
              <input
                type="number"
                min="0"
                className="form-input"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                required
                autoFocus
              />
              <span className="form-helper">
                {adjustType === 'add'
                  ? `New total will be: ${adjustTarget.stock + (parseInt(adjustQty, 10) || 0)} units`
                  : adjustType === 'subtract'
                  ? `New total will be: ${Math.max(0, adjustTarget.stock - (parseInt(adjustQty, 10) || 0))} units`
                  : `New total will be exactly: ${parseInt(adjustQty, 10) || 0} units`}
              </span>
            </div>

            <div className="form-group">
              <label className="form-label form-label-required">Reason for Adjustment</label>
              <select
                className="form-select"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
              >
                <option value="Restock / Atelier Shipment">Restock / Atelier Shipment</option>
                <option value="Damaged Goods Write-off">Damaged Goods Write-off</option>
                <option value="Physical Audit Reconciliation">Physical Audit Reconciliation</option>
                <option value="Customer Return Restocked">Customer Return Restocked</option>
                <option value="Showroom Display Allocation">Showroom Display Allocation</option>
                <option value="Other / Internal Correction">Other / Internal Correction</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Internal Audit Notes</label>
              <textarea
                className="form-textarea"
                placeholder="Optional explanation for internal records..."
                value={adjustNotes}
                onChange={(e) => setAdjustNotes(e.target.value)}
                rows={2}
              />
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
