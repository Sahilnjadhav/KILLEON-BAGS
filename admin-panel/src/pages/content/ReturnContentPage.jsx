import { useState, useMemo } from 'react';
import adminApi from '../../services/api';
import {
  RotateCcw,
  Save,
  Eye,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';

export default function ReturnContentPage() {
  const { returnContent, updateReturnContent } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(returnContent)));
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'preview'
  const [errors, setErrors] = useState({});
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(returnContent);
  }, [form, returnContent]);

  const validate = () => {
    const errs = {};
    if (form.returnWindowDays === '' || isNaN(form.returnWindowDays) || Number(form.returnWindowDays) < 1) {
      errs.returnWindowDays = 'Return window must be at least 1 day.';
    }
    if (form.exchangeWindowDays === '' || isNaN(form.exchangeWindowDays) || Number(form.exchangeWindowDays) < 1) {
      errs.exchangeWindowDays = 'Exchange window must be at least 1 day.';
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
      returnWindowDays: Number(form.returnWindowDays),
      exchangeWindowDays: Number(form.exchangeWindowDays),
    };
    try {
      await adminApi.content.update('return', { data: updatedForm });
      updateReturnContent(updatedForm);
      addToast('Return & Exchange policy published successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to publish Return Policy. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Accepted conditions
  const updateAcceptedCondition = (index, value) => {
    setForm((prev) => {
      const items = [...prev.acceptedConditions];
      items[index] = value;
      return { ...prev, acceptedConditions: items };
    });
  };

  const addAcceptedCondition = () => {
    setForm((prev) => ({
      ...prev,
      acceptedConditions: [...prev.acceptedConditions, ''],
    }));
  };

  const removeAcceptedCondition = (index) => {
    setForm((prev) => ({
      ...prev,
      acceptedConditions: prev.acceptedConditions.filter((_, i) => i !== index),
    }));
  };

  // Rejected conditions
  const updateRejectedCondition = (index, value) => {
    setForm((prev) => {
      const items = [...prev.rejectedConditions];
      items[index] = value;
      return { ...prev, rejectedConditions: items };
    });
  };

  const addRejectedCondition = () => {
    setForm((prev) => ({
      ...prev,
      rejectedConditions: [...prev.rejectedConditions, ''],
    }));
  };

  const removeRejectedCondition = (index) => {
    setForm((prev) => ({
      ...prev,
      rejectedConditions: prev.rejectedConditions.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RotateCcw size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Return &amp; Exchange Policy Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage customer return cutoffs, replacement eligibility, accepted quality criteria, and refund SLAs.</span>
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
            <span>{isSaving ? 'Publishing…' : hasChanges ? 'Publish Policy' : 'Published'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'editor' ? (
        <div className="content-split-layout with-preview">
          {/* Left Form */}
          <div>
            {/* Meta & Windows */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="form-section-title">Return &amp; Exchange Window Settings</h3>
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
                  <label className="form-label required">Doorstep Return Window (Days)</label>
                  <input
                    type="number"
                    className={`form-input ${errors.returnWindowDays ? 'error' : ''}`}
                    value={form.returnWindowDays}
                    onChange={(e) => setForm({ ...form, returnWindowDays: e.target.value })}
                  />
                  <span className="form-helper">Days from confirmed courier delivery (e.g. 7 days)</span>
                  {errors.returnWindowDays && <span className="form-error">{errors.returnWindowDays}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label required">Doorstep Exchange Window (Days)</label>
                  <input
                    type="number"
                    className={`form-input ${errors.exchangeWindowDays ? 'error' : ''}`}
                    value={form.exchangeWindowDays}
                    onChange={(e) => setForm({ ...form, exchangeWindowDays: e.target.value })}
                  />
                  <span className="form-helper">Window for size/color variant exchange (e.g. 7 days)</span>
                  {errors.exchangeWindowDays && <span className="form-error">{errors.exchangeWindowDays}</span>}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Doorstep Pickup Service</label>
                  <label className="toggle-switch" style={{ marginTop: '8px' }}>
                    <input
                      type="checkbox"
                      checked={form.doorstepPickupAvailable}
                      onChange={(e) => setForm({ ...form, doorstepPickupAvailable: e.target.checked })}
                    />
                    <span className="toggle-track" />
                    <span className="toggle-label">
                      {form.doorstepPickupAvailable ? 'Doorstep Reverse Courier Active' : 'Customer Self-Ship'}
                    </span>
                  </label>
                </div>

                <div className="form-group">
                  <label className="form-label">Refund Processing Timeline</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.refundProcessingDays}
                    onChange={(e) => setForm({ ...form, refundProcessingDays: e.target.value })}
                  />
                  <span className="form-helper">e.g. 5 to 7 business days</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Refund Settlement Modes</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.refundMode}
                  onChange={(e) => setForm({ ...form, refundMode: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Step-by-Step Customer Instructions</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.customerInstructions}
                  onChange={(e) => setForm({ ...form, customerInstructions: e.target.value })}
                />
              </div>
            </div>

            {/* Accepted Conditions */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Accepted Return Criteria ({form.acceptedConditions?.length || 0})</h3>
                  <p className="form-section-desc">Conditions under which returns and exchanges are approved without dispute.</p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addAcceptedCondition}>
                  <Plus size={14} />
                  <span>Add Criterion</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {form.acceptedConditions.map((cond, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ color: 'var(--color-success)', display: 'flex', alignItems: 'center' }}>
                      <CheckCircle2 size={16} />
                    </span>
                    <input
                      type="text"
                      className="form-input"
                      style={{ flex: 1 }}
                      value={cond}
                      onChange={(e) => updateAcceptedCondition(idx, e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ color: 'var(--color-danger)' }}
                      onClick={() => removeAcceptedCondition(idx)}
                      disabled={form.acceptedConditions.length <= 1}
                      title="Delete Criterion"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Rejected Conditions */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Rejected Return Conditions ({form.rejectedConditions?.length || 0})</h3>
                  <p className="form-section-desc">Scenarios where returns or refunds are declined according to policy.</p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addRejectedCondition}>
                  <Plus size={14} />
                  <span>Add Exception</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {form.rejectedConditions.map((cond, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{ color: 'var(--color-danger)', display: 'flex', alignItems: 'center' }}>
                      <XCircle size={16} />
                    </span>
                    <input
                      type="text"
                      className="form-input"
                      style={{ flex: 1 }}
                      value={cond}
                      onChange={(e) => updateRejectedCondition(idx, e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ color: 'var(--color-danger)' }}
                      onClick={() => removeRejectedCondition(idx)}
                      disabled={form.rejectedConditions.length <= 1}
                      title="Delete Exception"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Live Mini-Preview */}
          <div className="content-preview-pane">
            <div className="content-preview-header">
              <span>Customer Policy Preview</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>Live Output</span>
            </div>

            <div style={{ backgroundColor: '#fff', border: '1px solid var(--color-border)', borderRadius: '12px', padding: '1.25rem', fontSize: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <RotateCcw size={18} color="var(--color-warm-accent)" />
                <h4 style={{ margin: 0, fontSize: '14px', color: 'var(--color-primary-chocolate)' }}>
                  {form.returnWindowDays}-Day Hassle-Free Returns
                </h4>
              </div>

              <div style={{ backgroundColor: 'var(--color-cream-bg)', padding: '10px 12px', borderRadius: '6px', marginBottom: '14px', lineHeight: 1.5 }}>
                Doorstep exchange supported within <strong>{form.exchangeWindowDays} days</strong>. Refunds processed back to {form.refundMode} within <strong>{form.refundProcessingDays}</strong>.
              </div>

              <div style={{ marginBottom: '12px' }}>
                <strong style={{ display: 'block', color: 'var(--color-success)', marginBottom: '6px' }}>
                  Eligible for Return:
                </strong>
                <ul style={{ paddingLeft: '16px', margin: 0, display: 'flex', flexDirection: 'column', gap: '4px', color: '#555' }}>
                  {form.acceptedConditions.slice(0, 3).map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>

              <div>
                <strong style={{ display: 'block', color: 'var(--color-danger)', marginBottom: '6px' }}>
                  Non-Returnable:
                </strong>
                <ul style={{ paddingLeft: '16px', margin: 0, display: 'flex', flexDirection: 'column', gap: '4px', color: '#555' }}>
                  {form.rejectedConditions.slice(0, 3).map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full View */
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
              <RotateCcw size={22} color="var(--color-warm-accent)" style={{ marginBottom: '8px' }} />
              <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                {form.returnWindowDays}-Day Return Window
              </h4>
              <p style={{ fontSize: '12px', margin: 0, color: 'var(--color-text-secondary)' }}>
                Initiate doorstep reverse pickup from your account within {form.returnWindowDays} days of delivery.
              </p>
            </div>

            <div style={{ padding: '1.25rem', backgroundColor: '#FAF7F2', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
              <Clock size={22} color="var(--color-warm-accent)" style={{ marginBottom: '8px' }} />
              <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                {form.refundProcessingDays}
              </h4>
              <p style={{ fontSize: '12px', margin: 0, color: 'var(--color-text-secondary)' }}>
                Average banking turnaround to credit refunds to original payment instrument.
              </p>
            </div>

            <div style={{ padding: '1.25rem', backgroundColor: '#FAF7F2', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
              <ShieldCheck size={22} color="var(--color-warm-accent)" style={{ marginBottom: '8px' }} />
              <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                {form.doorstepPickupAvailable ? 'Free Doorstep Pickup' : 'Self-Ship Supported'}
              </h4>
              <p style={{ fontSize: '12px', margin: 0, color: 'var(--color-text-secondary)' }}>
                Courier executive collects parcel right at your address.
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem', marginBottom: '2rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--color-primary-chocolate)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={18} color="var(--color-success)" />
                <span>Accepted Conditions</span>
              </h3>
              <ul style={{ paddingLeft: '20px', margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
                {form.acceptedConditions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 style={{ fontSize: '1.15rem', color: 'var(--color-primary-chocolate)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <XCircle size={18} color="var(--color-danger)" />
                <span>Non-Returnable Conditions</span>
              </h3>
              <ul style={{ paddingLeft: '20px', margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
                {form.rejectedConditions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          </div>

          <div style={{ backgroundColor: '#FAF7F2', padding: '1.25rem', borderRadius: '8px', border: '1px solid var(--color-border)', fontSize: '13px', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
            <strong>How to Initiate:</strong> {form.customerInstructions}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Return Policy"
        message="Are you sure you want to discard your changes and revert to the saved policy?"
        confirmText="Revert Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(returnContent)));
          setErrors({});
          setIsResetConfirmOpen(false);
          addToast('Return policy reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
