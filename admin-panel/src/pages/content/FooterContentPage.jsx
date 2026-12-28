import { useState, useMemo } from 'react';
import adminApi from '../../services/api';
import {
  PanelBottom,
  Save,
  RotateCcw,
  Eye,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Layers,
  Lock,
  ExternalLink,
  ShieldCheck,
  Send,
  Edit2,
  CheckCircle2,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';

export default function FooterContentPage() {
  const { footerContent, updateFooterContent } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(footerContent)));
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'preview'
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Link Edit Modal State
  const [editingLink, setEditingLink] = useState(null); // { colId, linkIndex, link }
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkForm, setLinkForm] = useState({ label: '', url: '', isMandatory: false });

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(footerContent);
  }, [form, footerContent]);

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await adminApi.content.update('footer', { data: form });
      updateFooterContent(form);
      addToast('Footer configuration saved successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to save footer content. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Social link toggle & URL
  const updateSocialUrl = (id, url) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((s) => (s.id === id ? { ...s, url } : s)),
    }));
  };

  const toggleSocialActive = (id) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    }));
  };

  // Move link up/down in column
  const moveLink = (colId, linkIndex, dir) => {
    setForm((prev) => {
      const cols = prev.columns.map((c) => {
        if (c.id !== colId) return c;
        const target = linkIndex + dir;
        if (target < 0 || target >= c.links.length) return c;
        const newLinks = [...c.links];
        const temp = newLinks[linkIndex];
        newLinks[linkIndex] = newLinks[target];
        newLinks[target] = temp;
        return { ...c, links: newLinks };
      });
      return { ...prev, columns: cols };
    });
  };

  // Toggle link enabled in column
  const toggleLinkEnabled = (colId, linkId) => {
    setForm((prev) => {
      const cols = prev.columns.map((c) => {
        if (c.id !== colId) return c;
        return {
          ...c,
          links: c.links.map((l) => {
            if (l.id === linkId) {
              if (l.isMandatory && l.enabled) {
                addToast('Mandatory legal links must remain accessible.', 'warning');
                return l;
              }
              return { ...l, enabled: !l.enabled };
            }
            return l;
          }),
        };
      });
      return { ...prev, columns: cols };
    });
  };

  // Open Edit Link Modal
  const openEditLink = (colId, linkIndex, link) => {
    setEditingLink({ colId, linkIndex });
    setLinkForm({ label: link.label, url: link.url, isMandatory: !!link.isMandatory });
    setLinkModalOpen(true);
  };

  // Open Add Link Modal
  const openAddLink = (colId) => {
    setEditingLink({ colId, linkIndex: null });
    setLinkForm({ label: '', url: '/', isMandatory: false });
    setLinkModalOpen(true);
  };

  // Save Link Modal
  const handleSaveLink = (e) => {
    e.preventDefault();
    if (!linkForm.label.trim() || !linkForm.url.trim()) {
      addToast('Link label and destination path are required.', 'error');
      return;
    }

    setForm((prev) => {
      const cols = prev.columns.map((c) => {
        if (c.id !== editingLink.colId) return c;
        if (editingLink.linkIndex !== null) {
          // Edit existing
          const newLinks = [...c.links];
          newLinks[editingLink.linkIndex] = {
            ...newLinks[editingLink.linkIndex],
            label: linkForm.label,
            url: linkForm.url,
          };
          return { ...c, links: newLinks };
        } else {
          // Add new
          const newLinkItem = {
            id: `link-custom-${Date.now()}`,
            label: linkForm.label,
            url: linkForm.url,
            enabled: true,
            isMandatory: false,
          };
          return { ...c, links: [...c.links, newLinkItem] };
        }
      });
      return { ...prev, columns: cols };
    });

    setLinkModalOpen(false);
  };

  // Delete Link
  const deleteLink = (colId, link) => {
    if (link.isMandatory) {
      addToast('Cannot remove mandatory statutory or policy link.', 'error');
      return;
    }
    setForm((prev) => {
      const cols = prev.columns.map((c) => {
        if (c.id !== colId) return c;
        return {
          ...c,
          links: c.links.filter((l) => l.id !== link.id),
        };
      });
      return { ...prev, columns: cols };
    });
  };

  const currentYear = new Date().getFullYear();

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <PanelBottom size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Footer Navigation &amp; Content Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage customer website footer branding, newsletter prompt, column navigation links, and copyright text.</span>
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
              <span>Footer Editor</span>
            </button>
            <button
              type="button"
              className={`content-view-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              <Eye size={14} />
              <span>Live Footer Preview</span>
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
            <span>{isSaving ? 'Saving…' : hasChanges ? 'Save Footer' : 'Saved'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'editor' ? (
        <div className="content-split-layout with-preview">
          {/* Left Form */}
          <div>
            {/* Brand column & Copyright */}
            <div className="form-section">
              <h3 className="form-section-title">Brand Statement &amp; Copyright</h3>
              <p className="form-section-desc">The brand introduction paragraph displayed under the footer logo.</p>

              <div className="form-group">
                <label className="form-label">Footer Brand Descriptor</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={form.brandDescription}
                  onChange={(e) => setForm({ ...form, brandDescription: e.target.value })}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Copyright Notice Line</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.copyrightText}
                    onChange={(e) => setForm({ ...form, copyrightText: e.target.value })}
                  />
                  <span className="form-helper">{'{year}'} will be replaced automatically with current year.</span>
                </div>

                <div className="form-group">
                  <label className="form-label">Security &amp; Payment Badges Line</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.badgesText}
                    onChange={(e) => setForm({ ...form, badgesText: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Newsletter Section inside Footer */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Footer Newsletter Prompt</h3>
                  <p className="form-section-desc">The top newsletter invitation banner embedded inside the footer.</p>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={form.newsletter.enabled}
                    onChange={(e) =>
                      setForm({ ...form, newsletter: { ...form.newsletter, enabled: e.target.checked } })
                    }
                  />
                  <span className="toggle-track" />
                  <span className="toggle-label">{form.newsletter.enabled ? 'Enabled' : 'Hidden'}</span>
                </label>
              </div>

              {form.newsletter.enabled && (
                <>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label">Headline</label>
                      <input
                        type="text"
                        className="form-input"
                        value={form.newsletter.heading}
                        onChange={(e) =>
                          setForm({ ...form, newsletter: { ...form.newsletter, heading: e.target.value } })
                        }
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Button Text</label>
                      <input
                        type="text"
                        className="form-input"
                        value={form.newsletter.buttonText}
                        onChange={(e) =>
                          setForm({ ...form, newsletter: { ...form.newsletter, buttonText: e.target.value } })
                        }
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Invitation Subtext</label>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      value={form.newsletter.subtext}
                      onChange={(e) =>
                        setForm({ ...form, newsletter: { ...form.newsletter, subtext: e.target.value } })
                      }
                    />
                  </div>
                </>
              )}
            </div>

            {/* Social Media Channels */}
            <div className="form-section">
              <h3 className="form-section-title">Footer Social Media Icons</h3>
              <p className="form-section-desc">Enable, disable, or adjust official social media channel links.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {form.socialLinks.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 14px',
                      backgroundColor: 'var(--color-cream-bg)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <label className="toggle-switch" style={{ width: '130px' }}>
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        onChange={() => toggleSocialActive(s.id)}
                      />
                      <span className="toggle-track" />
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>{s.name}</span>
                    </label>

                    <input
                      type="url"
                      className="form-input"
                      style={{ flex: 1, fontSize: '12px' }}
                      value={s.url}
                      disabled={!s.enabled}
                      onChange={(e) => updateSocialUrl(s.id, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Navigation Columns */}
            {form.columns.map((col) => (
              <div key={col.id} className="form-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 className="form-section-title">Column: {col.title} ({col.links?.length || 0} links)</h3>
                    <p className="form-section-desc">Reorder, rename, or toggle visibility of navigation links.</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openAddLink(col.id)}
                  >
                    <Plus size={14} />
                    <span>Add Link</span>
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {col.links.map((link, idx) => (
                    <div
                      key={link.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        backgroundColor: link.enabled ? 'var(--color-white)' : 'var(--color-cream-bg)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        opacity: link.enabled ? 1 : 0.65,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <label className="toggle-switch">
                          <input
                            type="checkbox"
                            checked={link.enabled}
                            onChange={() => toggleLinkEnabled(col.id, link.id)}
                          />
                          <span className="toggle-track" />
                        </label>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-primary-chocolate)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>{link.label}</span>
                            {link.isMandatory && (
                              <span style={{ fontSize: '10px', backgroundColor: '#F8F4EE', padding: '1px 6px', borderRadius: '4px', color: 'var(--color-warm-accent)', fontWeight: 700 }}>
                                Required Legal
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                            {link.url}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === 0}
                          onClick={() => moveLink(col.id, idx, -1)}
                          title="Move Up"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === col.links.length - 1}
                          onClick={() => moveLink(col.id, idx, 1)}
                          title="Move Down"
                        >
                          <ChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => openEditLink(col.id, idx, link)}
                          title="Edit Link"
                        >
                          <Edit2 size={14} />
                        </button>
                        {!link.isMandatory && (
                          <button
                            type="button"
                            className="btn-icon"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => deleteLink(col.id, link)}
                            title="Delete Link"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Right Live Mini-Preview */}
          <div className="content-preview-pane">
            <div className="content-preview-header">
              <span>Dark Chocolate Footer Preview</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>Live Output</span>
            </div>

            <div className="footer-sim">
              {/* Newsletter simulation */}
              {form.newsletter.enabled && (
                <div style={{ paddingBottom: '16px', marginBottom: '16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#fff', marginBottom: '4px' }}>
                    {form.newsletter.heading}
                  </div>
                  <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.7)', marginBottom: '8px' }}>
                    {form.newsletter.subtext}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      placeholder={form.newsletter.placeholder}
                      style={{ flex: 1, height: '30px', fontSize: '11px', backgroundColor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '4px', color: '#fff', padding: '0 8px' }}
                      readOnly
                    />
                    <button type="button" style={{ height: '30px', padding: '0 12px', fontSize: '11px', backgroundColor: 'var(--color-warm-accent)', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 600 }}>
                      {form.newsletter.buttonText}
                    </button>
                  </div>
                </div>
              )}

              {/* Columns */}
              <div className="footer-sim-grid">
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#fff', letterSpacing: '0.08em', marginBottom: '6px' }}>
                    KILLEON <span style={{ fontSize: '10px', color: 'var(--color-warm-accent-light)' }}>BAGS</span>
                  </div>
                  <p style={{ fontSize: '10px', lineHeight: 1.5, color: 'rgba(255,255,255,0.7)', margin: '0 0 10px' }}>
                    {form.brandDescription}
                  </p>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {form.socialLinks.filter((s) => s.enabled).map((s) => (
                      <span key={s.id} style={{ fontSize: '10px', padding: '2px 6px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '3px' }}>
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>

                {form.columns.map((col) => (
                  <div key={col.id}>
                    <div className="footer-sim-col-title">{col.title}</div>
                    <ul className="footer-sim-links">
                      {col.links.filter((l) => l.enabled).map((link) => (
                        <li key={link.id}>
                          <span className="footer-sim-link">{link.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Bottom */}
              <div className="footer-sim-bottom">
                <div>{form.copyrightText.replace('{year}', currentYear)}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={12} color="var(--color-warm-accent)" />
                  <span>{form.badgesText}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Live Footer View */
        <div style={{ maxWidth: '1000px', margin: '0 auto', boxShadow: 'var(--shadow-xl)', borderRadius: '16px', overflow: 'hidden' }}>
          <div className="footer-sim" style={{ padding: '3rem 2.5rem 1.5rem' }}>
            {form.newsletter.enabled && (
              <div style={{ backgroundColor: 'rgba(255,255,255,0.06)', padding: '1.75rem', borderRadius: '12px', marginBottom: '2.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem' }}>
                <div style={{ maxWidth: '480px' }}>
                  <h3 style={{ fontSize: '1.3rem', color: '#fff', margin: '0 0 6px' }}>
                    {form.newsletter.heading}
                  </h3>
                  <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', margin: 0, lineHeight: 1.5 }}>
                    {form.newsletter.subtext}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', minWidth: '320px' }}>
                  <input
                    type="text"
                    placeholder={form.newsletter.placeholder}
                    style={{ flex: 1, height: '40px', backgroundColor: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '6px', color: '#fff', padding: '0 12px', fontSize: '13px' }}
                    readOnly
                  />
                  <button type="button" style={{ height: '40px', padding: '0 18px', backgroundColor: 'var(--color-warm-accent)', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: 600, fontSize: '13px' }}>
                    {form.newsletter.buttonText}
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '2.5rem', marginBottom: '3rem' }}>
              <div>
                <p style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', letterSpacing: '0.1em', margin: '0 0 10px' }}>
                  KILLEON <span style={{ fontSize: '13px', color: 'var(--color-warm-accent-light)' }}>BAGS</span>
                </p>
                <p style={{ fontSize: '13px', lineHeight: 1.6, color: 'rgba(255,255,255,0.7)', margin: '0 0 16px' }}>
                  {form.brandDescription}
                </p>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {form.socialLinks.filter((s) => s.enabled).map((s) => (
                    <span key={s.id} style={{ fontSize: '11px', padding: '4px 10px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '4px', color: '#fff' }}>
                      {s.name}
                    </span>
                  ))}
                </div>
              </div>

              {form.columns.map((col) => (
                <div key={col.id}>
                  <p style={{ fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.12em', fontWeight: 700, color: 'var(--color-warm-accent-light)', margin: '0 0 14px' }}>
                    {col.title}
                  </p>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {col.links.filter((l) => l.enabled).map((link) => (
                      <li key={link.id}>
                        <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)' }}>{link.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="footer-sim-bottom" style={{ fontSize: '12px', paddingTop: '1.5rem' }}>
              <div>{form.copyrightText.replace('{year}', currentYear)}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={16} color="var(--color-warm-accent)" />
                <span>{form.badgesText}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Link Edit / Add Modal */}
      <Modal
        isOpen={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title={editingLink?.linkIndex !== null ? 'Edit Footer Link' : 'Add Footer Link'}
        size="sm"
      >
        <form onSubmit={handleSaveLink}>
          <div className="form-group">
            <label className="form-label required">Link Display Label</label>
            <input
              type="text"
              className="form-input"
              value={linkForm.label}
              onChange={(e) => setLinkForm({ ...linkForm, label: e.target.value })}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label required">Target Path / URL</label>
            <input
              type="text"
              className="form-input"
              value={linkForm.url}
              onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })}
            />
          </div>

          <div className="modal-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '1.5rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLinkModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent btn-sm">
              Save Link
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Confirmation */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Footer Configuration"
        message="Are you sure you want to discard your changes and revert to the saved footer configuration?"
        confirmText="Revert Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(footerContent)));
          setIsResetConfirmOpen(false);
          addToast('Footer configuration reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
