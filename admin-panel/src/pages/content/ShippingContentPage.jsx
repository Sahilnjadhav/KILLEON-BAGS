import { useState, useMemo } from 'react';
import adminApi from '../../services/api';
import {
  Truck,
  Save,
  RotateCcw,
  Eye,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Clock,
  Layers,
  IndianRupee,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';

export default function ShippingContentPage() {
  const { shippingContent, updateShippingContent } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(shippingContent)));
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'preview'
  const [errors, setErrors] = useState({});
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Simulation calculator test value
  const [calcOrderAmount, setCalcOrderAmount] = useState(2499);

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(shippingContent);
  }, [form, shippingContent]);

  const validate = () => {
    const errs = {};
    if (form.freeShippingThreshold === '' || isNaN(form.freeShippingThreshold) || Number(form.freeShippingThreshold) < 0) {
      errs.freeShippingThreshold = 'Enter a valid non-negative free shipping threshold.';
    }
    if (form.flatShippingFee === '' || isNaN(form.flatShippingFee) || Number(form.flatShippingFee) < 0) {
      errs.flatShippingFee = 'Enter a valid non-negative flat shipping fee.';
    }
    if (form.codAvailable) {
      if (form.codFee === '' || isNaN(form.codFee) || Number(form.codFee) < 0) {
        errs.codFee = 'Enter a valid COD handling charge.';
      }
      if (form.codMaxLimit === '' || isNaN(form.codMaxLimit) || Number(form.codMaxLimit) <= 0) {
        errs.codMaxLimit = 'Enter a positive maximum order limit for COD.';
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      addToast('Please resolve validation errors before saving.', 'error');
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    const updatedForm = {
      ...form,
      freeShippingThreshold: Number(form.freeShippingThreshold),
      flatShippingFee: Number(form.flatShippingFee),
      codFee: Number(form.codFee),
      codMaxLimit: Number(form.codMaxLimit),
    };
    try {
      await adminApi.content.update('shipping', { data: updatedForm });
      updateShippingContent(updatedForm);
      addToast('Shipping & Delivery policies published successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to publish Shipping Policy. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleRegionActive = (id) => {
    setForm((prev) => ({
      ...prev,
      regions: prev.regions.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
    }));
  };

  const addRegion = () => {
    const newReg = {
      id: `reg-${Date.now()}`,
      name: 'New Custom Delivery Zone',
      estimate: '3 to 5 business days',
      active: true,
    };
    setForm((prev) => ({
      ...prev,
      regions: [...prev.regions, newReg],
    }));
  };

  const removeRegion = (id) => {
    setForm((prev) => ({
      ...prev,
      regions: prev.regions.filter((r) => r.id !== id),
    }));
  };

  const updateRegion = (id, field, value) => {
    setForm((prev) => ({
      ...prev,
      regions: prev.regions.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    }));
  };

  // Calculator preview calculation
  const calculatedShipping = useMemo(() => {
    const amount = Number(calcOrderAmount) || 0;
    const threshold = Number(form.freeShippingThreshold) || 1999;
    if (amount >= threshold) return 0;
    return Number(form.flatShippingFee) || 199;
  }, [calcOrderAmount, form.freeShippingThreshold, form.flatShippingFee]);

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Truck size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Shipping &amp; Delivery Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage pan-India shipping fees, free shipping thresholds, COD availability, and carrier SLAs.</span>
            <span>•</span>
            <span>Status: <StatusBadge status={form.status} /></span>
            <span>•</span>
            <span>Last Updated: {form.lastUpdated || 'Today'}</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="content-view-toggle">
            <button
              type="button"
              className={`content-view-btn ${activeTab === 'editor' ? 'active' : ''}`}
              onClick={() => setActiveTab('editor')}
            >
              <Layers size={14} />
              <span>Rules Editor</span>
            </button>
            <button
              type="button"
              className={`content-view-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              <Eye size={14} />
              <span>Customer Policy Preview</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsResetConfirmOpen(true)}
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            className="btn btn-accent btn-sm"
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
          >
            <Save size={14} />
            <span>{isSaving ? 'Publishing…' : hasChanges ? 'Publish Settings' : 'Published'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'editor' ? (
        <div className="content-split-layout with-preview">
          {/* Left Form */}
          <div>
            {/* General & Thresholds */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="form-section-title">Shipping Rates &amp; Free Delivery Threshold</h3>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.status === 'published'}
                    onChange={(e) => setForm({ ...form, status: e.target.checked ? 'published' : 'draft' })}
                  />
                  <span className="toggle-track" />
                  <span className="toggle-label">{form.status === 'published' ? 'Published' : 'Draft'}</span>
                </label>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label required">Free Shipping Threshold (₹ INR)</label>
                  <input
                    type="number"
                    className={`form-input ${errors.freeShippingThreshold ? 'error' : ''}`}
                    value={form.freeShippingThreshold}
                    onChange={(e) => setForm({ ...form, freeShippingThreshold: e.target.value })}
                  />
                  <span className="form-helper">Cart subtotal at or above which delivery is free (e.g. ₹1,999)</span>
                  {errors.freeShippingThreshold && <span className="form-error">{errors.freeShippingThreshold}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label required">Standard Flat Shipping Fee (₹ INR)</label>
                  <input
                    type="number"
                    className={`form-input ${errors.flatShippingFee ? 'error' : ''}`}
                    value={form.flatShippingFee}
                    onChange={(e) => setForm({ ...form, flatShippingFee: e.target.value })}
                  />
                  <span className="form-helper">Charge applied when cart subtotal is below threshold (e.g. ₹199)</span>
                  {errors.flatShippingFee && <span className="form-error">{errors.flatShippingFee}</span>}
                </div>
              </div>
            </div>

            {/* Cash on Delivery Settings */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Cash on Delivery (COD) Configuration</h3>
                  <p className="form-section-desc">Enable or restrict doorstep cash payment options across India.</p>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.codAvailable}
                    onChange={(e) => setForm({ ...form, codAvailable: e.target.checked })}
                  />
                  <span className="toggle-track" />
                  <span className="toggle-label">{form.codAvailable ? 'COD Active' : 'COD Disabled'}</span>
                </label>
              </div>

              {form.codAvailable && (
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label required">COD Handling Fee (₹ INR)</label>
                    <input
                      type="number"
                      className={`form-input ${errors.codFee ? 'error' : ''}`}
                      value={form.codFee}
                      onChange={(e) => setForm({ ...form, codFee: e.target.value })}
                    />
                    <span className="form-helper">Nominal verification surcharge for COD orders (e.g. ₹50)</span>
                    {errors.codFee && <span className="form-error">{errors.codFee}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label required">Maximum COD Cart Value (₹ INR)</label>
                    <input
                      type="number"
                      className={`form-input ${errors.codMaxLimit ? 'error' : ''}`}
                      value={form.codMaxLimit}
                      onChange={(e) => setForm({ ...form, codMaxLimit: e.target.value })}
                    />
                    <span className="form-helper">Above this order value, only prepaid transactions are accepted</span>
                    {errors.codMaxLimit && <span className="form-error">{errors.codMaxLimit}</span>}
                  </div>
                </div>
              )}
            </div>

            {/* Turnaround & Delivery SLAs */}
            <div className="form-section">
              <h3 className="form-section-title">Turnaround &amp; Delivery SLAs</h3>
              <p className="form-section-desc">Transit expectations communicated in policies and checkout estimates.</p>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label">Warehouse Dispatch Window</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.dispatchTime}
                    onChange={(e) => setForm({ ...form, dispatchTime: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Metro Transit Estimate</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.estimatedDeliveryMetro}
                    onChange={(e) => setForm({ ...form, estimatedDeliveryMetro: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Regional Transit Estimate</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.estimatedDeliveryRegional}
                    onChange={(e) => setForm({ ...form, estimatedDeliveryRegional: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Verified Carrier Logistic Partners</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.carrierPartners}
                  onChange={(e) => setForm({ ...form, carrierPartners: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Tamper-Proof Packaging Instructions</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.packagingInstructions}
                  onChange={(e) => setForm({ ...form, packagingInstructions: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Transit Insurance Statement</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.insuranceText}
                  onChange={(e) => setForm({ ...form, insuranceText: e.target.value })}
                />
              </div>
            </div>

            {/* Delivery Regions */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Supported Delivery Regions ({form.regions?.length || 0})</h3>
                  <p className="form-section-desc">Manage geographical delivery tiers and transit SLAs.</p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addRegion}>
                  <Plus size={14} />
                  <span>Add Region</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {form.regions.map((reg) => (
                  <div
                    key={reg.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px',
                      backgroundColor: 'var(--color-cream-bg)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      gap: '10px',
                    }}
                  >
                    <div style={{ flex: '1 1 220px' }}>
                      <input
                        type="text"
                        className="form-input"
                        style={{ fontWeight: 600, fontSize: '13px' }}
                        value={reg.name}
                        onChange={(e) => updateRegion(reg.id, 'name', e.target.value)}
                      />
                    </div>
                    <div style={{ flex: '0 1 180px' }}>
                      <input
                        type="text"
                        className="form-input"
                        style={{ fontSize: '12px' }}
                        value={reg.estimate}
                        onChange={(e) => updateRegion(reg.id, 'estimate', e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <label className="toggle-switch">
                        <input
                          type="checkbox"
                          checked={reg.active}
                          onChange={() => toggleRegionActive(reg.id)}
                        />
                        <span className="toggle-track" />
                        <span style={{ fontSize: '11px', fontWeight: 600 }}>{reg.active ? 'Active' : 'Inactive'}</span>
                      </label>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() => removeRegion(reg.id)}
                        disabled={form.regions.length <= 1}
                        title="Remove Region"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Live Mini-Preview & Fee Calculator */}
          <div className="content-preview-pane">
            <div className="content-preview-header">
              <span>Customer Checkout Simulator</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>Fee Engine</span>
            </div>

            {/* Interactive Calculator */}
            <div style={{ backgroundColor: '#fff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '8px' }}>
                Test Checkout Order Calculator
              </div>
              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label">Simulate Cart Subtotal (₹)</label>
                <input
                  type="number"
                  className="form-input"
                  value={calcOrderAmount}
                  onChange={(e) => setCalcOrderAmount(e.target.value)}
                />
              </div>

              <div style={{ backgroundColor: 'var(--color-cream-bg)', padding: '12px', borderRadius: '8px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Cart Amount:</span>
                  <strong>₹{Number(calcOrderAmount || 0).toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span>Shipping Fee:</span>
                  {calculatedShipping === 0 ? (
                    <span style={{ color: 'var(--color-success)', fontWeight: 700 }}>FREE (Complimentary)</span>
                  ) : (
                    <strong>₹{calculatedShipping}</strong>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid var(--color-border)', fontWeight: 700 }}>
                  <span>Customer Total:</span>
                  <span>₹{(Number(calcOrderAmount || 0) + calculatedShipping).toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* Quick Policy Card */}
            <div style={{ backgroundColor: '#fff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem', fontSize: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <Truck size={16} color="var(--color-warm-accent)" />
                <strong style={{ color: 'var(--color-primary-chocolate)' }}>Pan-India Shipping Highlights</strong>
              </div>
              <ul style={{ paddingLeft: '16px', margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', color: 'var(--color-text-secondary)' }}>
                <li>Complimentary courier above <strong>₹{form.freeShippingThreshold}</strong>.</li>
                <li>Flat <strong>₹{form.flatShippingFee}</strong> on smaller orders.</li>
                <li>Dispatch within <strong>{form.dispatchTime}</strong>.</li>
                <li>Metro delivery: <strong>{form.estimatedDeliveryMetro}</strong>.</li>
                <li>{form.codAvailable ? `COD supported up to ₹${form.codMaxLimit}.` : 'Prepaid orders only.'}</li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        /* Full Policy Customer View */
        <div style={{ maxWidth: '820px', margin: '0 auto', backgroundColor: '#fff', padding: '3rem 2.5rem', borderRadius: '16px', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-md)' }}>
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <span style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--color-warm-accent)', fontWeight: 800 }}>
              {form.subtitle}
            </span>
            <h2 style={{ fontSize: '2rem', color: 'var(--color-primary-chocolate)', margin: '8px 0 10px' }}>
              {form.title}
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', maxWidth: '620px', margin: '0 auto' }}>
              {form.description}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
            <div style={{ padding: '1.25rem', backgroundColor: '#FAF7F2', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
              <Truck size={22} color="var(--color-warm-accent)" style={{ marginBottom: '8px' }} />
              <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                Free Delivery Above ₹{form.freeShippingThreshold}
              </h4>
              <p style={{ fontSize: '12px', margin: 0, color: 'var(--color-text-secondary)' }}>
                Orders under ₹{form.freeShippingThreshold} incur a flat delivery fee of ₹{form.flatShippingFee}.
              </p>
            </div>

            <div style={{ padding: '1.25rem', backgroundColor: '#FAF7F2', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
              <Clock size={22} color="var(--color-warm-accent)" style={{ marginBottom: '8px' }} />
              <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                {form.estimatedDeliveryMetro}
              </h4>
              <p style={{ fontSize: '12px', margin: 0, color: 'var(--color-text-secondary)' }}>
                Average express transit to major Indian metros (Bengaluru, Mumbai, Delhi, etc).
              </p>
            </div>

            <div style={{ padding: '1.25rem', backgroundColor: '#FAF7F2', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
              <ShieldCheck size={22} color="var(--color-warm-accent)" style={{ marginBottom: '8px' }} />
              <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                100% Transit Insured
              </h4>
              <p style={{ fontSize: '12px', margin: 0, color: 'var(--color-text-secondary)' }}>
                All consignments are fully insured against loss or damage in transit.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', fontSize: '14px', lineHeight: 1.8, color: 'var(--color-text-secondary)' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--color-primary-chocolate)', marginBottom: '6px' }}>
                Dispatched With Care
              </h3>
              <p style={{ margin: 0 }}>{form.packagingInstructions}</p>
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--color-primary-chocolate)', marginBottom: '6px' }}>
                Logistics Partners
              </h3>
              <p style={{ margin: 0 }}>Express air parcels handled by: {form.carrierPartners}.</p>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Shipping Settings"
        message="Are you sure you want to discard your changes and revert to the saved shipping policy?"
        confirmText="Revert Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(shippingContent)));
          setErrors({});
          setIsResetConfirmOpen(false);
          addToast('Shipping settings reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
