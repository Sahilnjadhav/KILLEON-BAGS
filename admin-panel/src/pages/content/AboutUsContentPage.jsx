import { useState, useMemo } from 'react';
import {
  Info,
  Save,
  RotateCcw,
  Eye,
  Plus,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
  Layers,
  Sparkles,
  Upload,
} from 'lucide-react';
import adminApi from '../../services/api';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';

export default function AboutUsContentPage() {
  const { aboutContent, updateAboutContent } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(aboutContent)));
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'preview'
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(aboutContent);
  }, [form, aboutContent]);

  const [isSaving, setIsSaving] = useState(false);
  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await adminApi.content.update('about', { data: form });
      updateAboutContent(form);
      addToast('About Us page content published successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to publish About Us content. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleHeroImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type)) {
      addToast('Please select a valid image file (JPG, PNG, WebP).', 'error');
      return;
    }

    setUploadingHero(true);
    try {
      const res = await adminApi.upload.single(file, 'killeon-bags/website-content');
      if (res && (res.url || res.image?.url)) {
        const url = res.url || res.image.url;
        const publicId = res.publicId || res.image?.publicId || '';
        setForm((prev) => ({
          ...prev,
          heroImage: url,
          heroImagePublicId: publicId,
        }));
        addToast('Atelier workshop banner uploaded to Cloudinary!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Image upload failed.', 'error');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  // Paragraph handlers
  const updateParagraph = (index, value) => {
    setForm((prev) => {
      const paras = [...prev.storyParagraphs];
      paras[index] = value;
      return { ...prev, storyParagraphs: paras };
    });
  };

  const addParagraph = () => {
    setForm((prev) => ({
      ...prev,
      storyParagraphs: [...prev.storyParagraphs, ''],
    }));
  };

  const removeParagraph = (index) => {
    setForm((prev) => ({
      ...prev,
      storyParagraphs: prev.storyParagraphs.filter((_, i) => i !== index),
    }));
  };

  // Craftsmanship handlers
  const updateHighlight = (index, field, value) => {
    setForm((prev) => {
      const items = [...prev.craftsmanshipHighlights];
      items[index] = { ...items[index], [field]: value };
      return { ...prev, craftsmanshipHighlights: items };
    });
  };

  const addHighlight = () => {
    const newItem = {
      id: `ch-${Date.now()}`,
      title: 'New Craftsmanship Standard',
      description: 'Detail the specialized construction or leather treatment.',
    };
    setForm((prev) => ({
      ...prev,
      craftsmanshipHighlights: [...prev.craftsmanshipHighlights, newItem],
    }));
  };

  const removeHighlight = (index) => {
    setForm((prev) => ({
      ...prev,
      craftsmanshipHighlights: prev.craftsmanshipHighlights.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Info size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">About Us Page Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage brand origin narrative, atelier workshop photos, and engineering highlights.</span>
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
              <span>Content Editor</span>
            </button>
            <button
              type="button"
              className={`content-view-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              <Eye size={14} />
              <span>Customer View Preview</span>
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
            <span>{isSaving ? 'Publishing…' : hasChanges ? 'Publish Changes' : 'Published'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'editor' ? (
        <div className="content-split-layout with-preview">
          {/* Left Form */}
          <div>
            {/* Header & Status Card */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="form-section-title">Page Headings &amp; Meta</h3>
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
                  <label className="form-label">Page Title Heading</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Introductory Description</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>

            {/* Atelier Workshop Banner Image */}
            <div className="form-section">
              <h3 className="form-section-title">Atelier Workshop Hero Banner</h3>
              <p className="form-section-desc">The panoramic image showcased beneath the About page header.</p>

              <div className="form-group">
                <label className="form-label">Banner Image (Uploads to Cloudinary)</label>
                <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
                  {form.heroImage ? (
                    <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                      <img
                        src={form.heroImage}
                        alt="Atelier Banner"
                        className="image-preview-img"
                        style={{ width: 140, height: 90, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                      />
                      <button
                        type="button"
                        className="image-preview-remove"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            heroImage: '',
                            heroImagePublicId: '',
                          }))
                        }
                        title="Remove banner"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <label className="image-upload-box" style={{ flex: 1, cursor: 'pointer' }}>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/jpg"
                        style={{ display: 'none' }}
                        onChange={handleHeroImageUpload}
                        disabled={uploadingHero}
                      />
                      <Upload size={20} style={{ color: 'var(--color-warm-accent)', margin: '0 auto 4px' }} />
                      <div style={{ fontSize: 'var(--font-size-xs)' }}>
                        {uploadingHero ? 'Uploading to Cloudinary...' : 'Upload atelier banner image'}
                      </div>
                      <div className="form-helper">PNG, JPG, WebP up to 5MB</div>
                    </label>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Banner Overlay Caption Text</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.heroCaption}
                  onChange={(e) => setForm({ ...form, heroCaption: e.target.value })}
                />
              </div>
            </div>

            {/* Brand Narrative Paragraphs */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Brand Origin Story</h3>
                  <p className="form-section-desc">Add or edit narrative paragraphs about the craftsmanship philosophy.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={addParagraph}
                >
                  <Plus size={14} />
                  <span>Add Paragraph</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {form.storyParagraphs.map((para, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <label className="form-label">Paragraph {idx + 1}</label>
                      <textarea
                        className="form-textarea"
                        rows={4}
                        value={para}
                        onChange={(e) => updateParagraph(idx, e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ marginTop: '26px', color: 'var(--color-danger)' }}
                      onClick={() => removeParagraph(idx)}
                      disabled={form.storyParagraphs.length <= 1}
                      title="Delete Paragraph"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Craftsmanship Highlights */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div>
                  <h3 className="form-section-title">Craftsmanship &amp; Engineering Standards</h3>
                  <p className="form-section-desc">Key pillars detailing EVA foam armor, YKK hardware, and vegan leather.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={addHighlight}
                >
                  <Plus size={14} />
                  <span>Add Highlight</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {form.craftsmanshipHighlights.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    style={{
                      padding: '12px',
                      backgroundColor: 'var(--color-cream-bg)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <div className="form-group" style={{ flex: 1, marginBottom: 0, marginRight: '12px' }}>
                        <label className="form-label">Highlight Title</label>
                        <input
                          type="text"
                          className="form-input"
                          value={item.title}
                          onChange={(e) => updateHighlight(idx, 'title', e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() => removeHighlight(idx)}
                        disabled={form.craftsmanshipHighlights.length <= 1}
                        title="Delete Highlight"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-textarea"
                        rows={2}
                        value={item.description}
                        onChange={(e) => updateHighlight(idx, 'description', e.target.value)}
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
              <span>Customer Page Mockup</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>About Us</span>
            </div>

            <div className="customer-sim-box">
              <div style={{ padding: '1.5rem', backgroundColor: '#fff' }}>
                <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--color-warm-accent)', fontWeight: 700 }}>
                  {form.subtitle}
                </span>
                <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', margin: '4px 0 8px', lineHeight: 1.3 }}>
                  {form.title}
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: '14px' }}>
                  {form.description}
                </p>

                {/* Banner preview */}
                <div style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', height: '160px', marginBottom: '16px' }}>
                  <img
                    src={form.heroImage}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(to top, rgba(36,23,16,0.7) 0%, transparent 60%)',
                      display: 'flex',
                      alignItems: 'flex-end',
                      padding: '10px',
                      color: '#fff',
                      fontSize: '10px',
                      fontWeight: 600,
                    }}
                  >
                    {form.heroCaption}
                  </div>
                </div>

                {/* Narrative Preview */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11px', color: '#555', lineHeight: 1.6 }}>
                  {form.storyParagraphs.map((p, i) => (
                    <p key={i} style={{ margin: 0 }}>{p}</p>
                  ))}
                </div>

                {/* Highlights Preview */}
                <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--color-border)' }}>
                  <h4 style={{ fontSize: '12px', color: 'var(--color-primary-chocolate)', marginBottom: '8px' }}>
                    Craftsmanship Standards
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                    {form.craftsmanshipHighlights.map((item, i) => (
                      <div key={i} style={{ padding: '8px', backgroundColor: 'var(--color-cream-bg)', borderRadius: '4px' }}>
                        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
                          {item.title}
                        </div>
                        <div style={{ fontSize: '9px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                          {item.description}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Customer Page View */
        <div className="customer-sim-box" style={{ maxWidth: '840px', margin: '0 auto', padding: '2.5rem', backgroundColor: '#fff', boxShadow: 'var(--shadow-lg)' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <span style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--color-warm-accent)', fontWeight: 800 }}>
              {form.subtitle}
            </span>
            <h2 style={{ fontSize: '2rem', color: 'var(--color-primary-chocolate)', margin: '8px 0 12px', lineHeight: 1.25 }}>
              {form.title}
            </h2>
            <p style={{ fontSize: '15px', color: 'var(--color-text-secondary)', maxWidth: '640px', margin: '0 auto', lineHeight: 1.65 }}>
              {form.description}
            </p>
          </div>

          <div style={{ borderRadius: '16px', overflow: 'hidden', height: '320px', position: 'relative', marginBottom: '2.5rem', boxShadow: 'var(--shadow-md)' }}>
            <img src={form.heroImage} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(36,23,16,0.7) 0%, transparent 50%)', display: 'flex', alignItems: 'flex-end', padding: '1.5rem', color: '#fff', fontSize: '14px', fontWeight: 600 }}>
              {form.heroCaption}
            </div>
          </div>

          <div style={{ fontSize: '16px', lineHeight: 1.85, color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: '1.5rem', marginBottom: '3rem' }}>
            {form.storyParagraphs.map((p, i) => (
              <p key={i} style={{ margin: 0 }}>{p}</p>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '2.5rem' }}>
            <h3 style={{ textAlign: 'center', fontSize: '1.4rem', color: 'var(--color-primary-chocolate)', marginBottom: '1.75rem' }}>
              Craftsmanship &amp; Engineering Highlights
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
              {form.craftsmanshipHighlights.map((item, i) => (
                <div key={i} style={{ padding: '1.25rem', backgroundColor: '#FAF7F2', borderRadius: '8px', border: '1px solid var(--color-border)' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '6px' }}>
                    {item.title}
                  </h4>
                  <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset About Us Content"
        message="Are you sure you want to revert all changes to the About Us page back to the saved state?"
        confirmText="Revert Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(aboutContent)));
          setIsResetConfirmOpen(false);
          addToast('About Us content reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
