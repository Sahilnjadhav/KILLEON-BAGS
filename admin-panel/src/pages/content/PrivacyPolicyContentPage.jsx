import { useState, useMemo } from 'react';
import adminApi from '../../services/api';
import {
  Lock,
  Save,
  RotateCcw,
  Eye,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  AlertTriangle,
  Layers,
  FileCheck,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';

export default function PrivacyPolicyContentPage() {
  const { privacyContent, updatePrivacyContent } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(privacyContent)));
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'preview'
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(privacyContent);
  }, [form, privacyContent]);

  const handleSave = async () => {
    if (!form.title?.trim()) {
      addToast('Page title is required.', 'error');
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    try {
      await adminApi.content.update('privacy', { data: form });
      updatePrivacyContent(form);
      addToast('Privacy Policy published successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to publish Privacy Policy. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Section mutations
  const updateSection = (index, field, value) => {
    setForm((prev) => {
      const secs = [...prev.sections];
      secs[index] = { ...secs[index], [field]: value };
      return { ...prev, sections: secs };
    });
  };

  const addSection = () => {
    const newSec = {
      id: `sec-${Date.now()}`,
      heading: `${form.sections.length + 1}. New Policy Clause`,
      content: 'Enter detailed legal disclosure text here.',
    };
    setForm((prev) => ({
      ...prev,
      sections: [...prev.sections, newSec],
    }));
  };

  const removeSection = (index) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== index),
    }));
  };

  const moveSection = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= form.sections.length) return;
    setForm((prev) => {
      const secs = [...prev.sections];
      const temp = secs[index];
      secs[index] = secs[target];
      secs[target] = temp;
      return { ...prev, sections: secs };
    });
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Privacy Policy Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage customer data protection terms, DPDP compliance disclosures, and grievance contacts.</span>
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
              <span>Section Editor</span>
            </button>
            <button
              type="button"
              className={`content-view-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              <Eye size={14} />
              <span>Document Preview</span>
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
            {/* Meta & Draft Toggle */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="form-section-title">Policy Metadata &amp; Publishing Status</h3>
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
                  <label className="form-label">Subtitle Eyebrow</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Document Title</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Policy Summary Description</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Legal Draft Warning Banner Text</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.draftDisclaimer}
                  onChange={(e) => setForm({ ...form, draftDisclaimer: e.target.value })}
                />
                <span className="form-helper">Disclosed transparently to store visitors that terms represent draft prototype clauses pending legal review.</span>
              </div>
            </div>

            {/* Sections Accordion */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Structured Policy Clauses ({form.sections?.length || 0})</h3>
                  <p className="form-section-desc">Manage headings, collection criteria, DPDP rights, and security disclosures.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={addSection}
                >
                  <Plus size={14} />
                  <span>Add Section</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {form.sections.map((sec, idx) => (
                  <div
                    key={sec.id || idx}
                    style={{
                      padding: '14px',
                      backgroundColor: 'var(--color-cream-bg)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <div className="form-group" style={{ flex: 1, marginBottom: 0, marginRight: '10px' }}>
                        <input
                          type="text"
                          className="form-input"
                          style={{ fontWeight: 700 }}
                          value={sec.heading}
                          onChange={(e) => updateSection(idx, 'heading', e.target.value)}
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          title="Move Up"
                        >
                          <ChevronUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === form.sections.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          title="Move Down"
                        >
                          <ChevronDown size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => removeSection(idx)}
                          disabled={form.sections.length <= 1}
                          title="Delete Section"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <textarea
                        className="form-textarea"
                        rows={4}
                        value={sec.content}
                        onChange={(e) => updateSection(idx, 'content', e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Live Mini-Preview */}
          <div className="content-preview-pane">
            <div className="content-preview-header">
              <span>Customer Document Preview</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>Privacy Policy</span>
            </div>

            <div className="policy-doc-preview">
              <div className="policy-doc-alert">
                <AlertTriangle size={18} color="var(--color-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{form.draftDisclaimer}</span>
              </div>

              <div className="policy-doc-title">{form.title}</div>
              <div className="policy-doc-meta">
                <span>{form.subtitle}</span> • <span>Updated: {form.lastUpdated || 'Today'}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {form.sections.map((s, i) => (
                  <div key={i} className="policy-doc-section">
                    <h4>{s.heading}</h4>
                    <p style={{ margin: 0 }}>{s.content}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Document View */
        <div style={{ maxWidth: '820px', margin: '0 auto', backgroundColor: '#fff', padding: '3rem 2.5rem', borderRadius: '16px', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-md)' }}>
          <div className="policy-doc-alert" style={{ marginBottom: '2rem' }}>
            <AlertTriangle size={20} color="var(--color-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '13px' }}>
              <strong>DRAFT POLICY FOR REVIEW:</strong> {form.draftDisclaimer}
            </div>
          </div>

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

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', fontSize: '15px', lineHeight: 1.85, color: 'var(--color-text-secondary)' }}>
            {form.sections.map((sec, idx) => (
              <div key={idx}>
                <h3 style={{ fontSize: '1.2rem', color: 'var(--color-primary-chocolate)', marginBottom: '8px' }}>
                  {sec.heading}
                </h3>
                <p style={{ margin: 0 }}>{sec.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Privacy Policy"
        message="Are you sure you want to discard your changes and revert to the saved policy?"
        confirmText="Revert Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(privacyContent)));
          setIsResetConfirmOpen(false);
          addToast('Privacy policy reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
