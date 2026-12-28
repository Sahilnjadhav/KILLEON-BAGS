import { useState, useMemo } from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Save,
  RotateCcw,
  Eye,
  AlertCircle,
  ExternalLink,
  Layers,
  Building,
  CheckCircle2,
} from 'lucide-react';
import adminApi from '../../services/api';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';

// Helper validation functions
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidUrl(url) {
  if (!url || !url.trim()) return true;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export default function ContactUsContentPage() {
  const { contactContent, updateContactContent } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(contactContent)));
  const [activeTab, setActiveTab] = useState('editor'); // 'editor' | 'preview'
  const [errors, setErrors] = useState({});
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(contactContent);
  }, [form, contactContent]);

  const validate = () => {
    const errs = {};
    if (!form.officialEmail?.trim()) {
      errs.officialEmail = 'Official contact email is required.';
    } else if (!isValidEmail(form.officialEmail)) {
      errs.officialEmail = 'Please provide a valid email address.';
    }

    if (!form.helplinePhone?.trim()) {
      errs.helplinePhone = 'Customer helpline phone is required.';
    }

    if (!form.businessAddress?.trim()) {
      errs.businessAddress = 'Physical atelier address is required.';
    }

    // Validate social links
    if (form.socialLinks?.instagram && !isValidUrl(form.socialLinks.instagram)) {
      errs.instagram = 'Invalid Instagram URL format.';
    }
    if (form.socialLinks?.facebook && !isValidUrl(form.socialLinks.facebook)) {
      errs.facebook = 'Invalid Facebook URL format.';
    }
    if (form.socialLinks?.twitter && !isValidUrl(form.socialLinks.twitter)) {
      errs.twitter = 'Invalid Twitter / X URL format.';
    }
    if (form.socialLinks?.linkedin && !isValidUrl(form.socialLinks.linkedin)) {
      errs.linkedin = 'Invalid LinkedIn URL format.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      addToast('Please resolve validation errors before saving.', 'error');
      return;
    }
    setIsSaving(true);
    try {
      await adminApi.content.update('contact', { data: form });
      updateContactContent(form);
      addToast('Contact page details published successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to publish contact content. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Phone size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Contact Us &amp; Concierge Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Customer service hotlines, official atelier venue, operating hours, and corporate inquiry text.</span>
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
              <span>Contact Editor</span>
            </button>
            <button
              type="button"
              className={`content-view-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              <Eye size={14} />
              <span>Live Card Preview</span>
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
            {/* Header copy */}
            <div className="form-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 className="form-section-title">Page Headings</h3>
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
                  <label className="form-label">Page Title</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Page Subtext</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>

            {/* Atelier Concierge Desk Information */}
            <div className="form-section">
              <h3 className="form-section-title">Concierge Card Contact Information</h3>
              <p className="form-section-desc">The prominent dark-chocolate concierge card displayed beside the contact form.</p>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Card Eyebrow Tag</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.conciergeEyebrow}
                    onChange={(e) => setForm({ ...form, conciergeEyebrow: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Card Main Title</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.conciergeTitle}
                    onChange={(e) => setForm({ ...form, conciergeTitle: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Card Description</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.conciergeDescription}
                  onChange={(e) => setForm({ ...form, conciergeDescription: e.target.value })}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label required">Customer Support Helpline Phone</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className={`form-input ${errors.helplinePhone ? 'error' : ''}`}
                      value={form.helplinePhone}
                      onChange={(e) => {
                        setForm({ ...form, helplinePhone: e.target.value });
                        if (errors.helplinePhone) setErrors({ ...errors, helplinePhone: null });
                      }}
                      placeholder="+91 80000 12345"
                    />
                  </div>
                  {errors.helplinePhone && <span className="form-error">{errors.helplinePhone}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label required">Official Electronic Mail (care@)</label>
                  <input
                    type="email"
                    className={`form-input ${errors.officialEmail ? 'error' : ''}`}
                    value={form.officialEmail}
                    onChange={(e) => {
                      setForm({ ...form, officialEmail: e.target.value });
                      if (errors.officialEmail) setErrors({ ...errors, officialEmail: null });
                    }}
                    placeholder="care@killeonbags.com"
                  />
                  {errors.officialEmail && <span className="form-error">{errors.officialEmail}</span>}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label required">Registered Office &amp; Atelier Venue Address</label>
                <textarea
                  className={`form-textarea ${errors.businessAddress ? 'error' : ''}`}
                  rows={2}
                  value={form.businessAddress}
                  onChange={(e) => {
                    setForm({ ...form, businessAddress: e.target.value });
                    if (errors.businessAddress) setErrors({ ...errors, businessAddress: null });
                  }}
                />
                {errors.businessAddress && <span className="form-error">{errors.businessAddress}</span>}
              </div>

              <div className="form-group">
                <label className="form-label">Operating Hours &amp; Days</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.operatingHours}
                  onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Corporate &amp; Executive Orders Notice</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={form.corporateNotice}
                  onChange={(e) => setForm({ ...form, corporateNotice: e.target.value })}
                />
              </div>
            </div>

            {/* Social Media Channels */}
            <div className="form-section">
              <h3 className="form-section-title">Official Social Media URLs</h3>
              <p className="form-section-desc">Public channel links for Instagram, Facebook, Twitter, and LinkedIn.</p>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Instagram Channel</label>
                  <input
                    type="url"
                    className={`form-input ${errors.instagram ? 'error' : ''}`}
                    value={form.socialLinks?.instagram || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        socialLinks: { ...form.socialLinks, instagram: e.target.value },
                      })
                    }
                  />
                  {errors.instagram && <span className="form-error">{errors.instagram}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">Facebook Page</label>
                  <input
                    type="url"
                    className={`form-input ${errors.facebook ? 'error' : ''}`}
                    value={form.socialLinks?.facebook || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        socialLinks: { ...form.socialLinks, facebook: e.target.value },
                      })
                    }
                  />
                  {errors.facebook && <span className="form-error">{errors.facebook}</span>}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Twitter / X Handle</label>
                  <input
                    type="url"
                    className={`form-input ${errors.twitter ? 'error' : ''}`}
                    value={form.socialLinks?.twitter || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        socialLinks: { ...form.socialLinks, twitter: e.target.value },
                      })
                    }
                  />
                  {errors.twitter && <span className="form-error">{errors.twitter}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label">LinkedIn Corporate</label>
                  <input
                    type="url"
                    className={`form-input ${errors.linkedin ? 'error' : ''}`}
                    value={form.socialLinks?.linkedin || ''}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        socialLinks: { ...form.socialLinks, linkedin: e.target.value },
                      })
                    }
                  />
                  {errors.linkedin && <span className="form-error">{errors.linkedin}</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Right Live Mini-Preview */}
          <div className="content-preview-pane">
            <div className="content-preview-header">
              <span>Customer Concierge Card</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>Live Output</span>
            </div>

            <div
              style={{
                backgroundColor: 'var(--color-primary-chocolate)',
                color: '#fff',
                borderRadius: '16px',
                padding: '1.75rem',
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem',
              }}
            >
              <div>
                <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--color-warm-accent-light)', fontWeight: 800 }}>
                  {form.conciergeEyebrow}
                </span>
                <h3 style={{ fontSize: '1.25rem', color: '#fff', margin: '4px 0 6px' }}>
                  {form.conciergeTitle}
                </h3>
                <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.75)', lineHeight: 1.5, margin: 0 }}>
                  {form.conciergeDescription}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '12px' }}>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <Phone size={16} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, color: '#fff' }}>Customer Helpline</div>
                    <div style={{ color: 'rgba(255,255,255,0.75)' }}>{form.helplinePhone}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <Mail size={16} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, color: '#fff' }}>Electronic Mail</div>
                    <div style={{ color: 'rgba(255,255,255,0.75)' }}>{form.officialEmail}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <MapPin size={16} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, color: '#fff' }}>Atelier Venue</div>
                    <div style={{ color: 'rgba(255,255,255,0.75)', lineHeight: 1.4 }}>{form.businessAddress}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <Clock size={16} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, color: '#fff' }}>Operating Hours</div>
                    <div style={{ color: 'rgba(255,255,255,0.75)' }}>{form.operatingHours}</div>
                  </div>
                </div>
              </div>

              {form.corporateNotice && (
                <div
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    padding: '10px 12px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    color: 'rgba(255,255,255,0.85)',
                    lineHeight: 1.45,
                  }}
                >
                  <strong>Corporate Inquiries:</strong> {form.corporateNotice}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Full Live Card View */
        <div style={{ maxWidth: '800px', margin: '0 auto', backgroundColor: '#fff', padding: '2.5rem', borderRadius: '16px', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-md)' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--color-warm-accent)', fontWeight: 800 }}>
              {form.subtitle}
            </span>
            <h2 style={{ fontSize: '1.8rem', color: 'var(--color-primary-chocolate)', margin: '6px 0 10px' }}>
              {form.title}
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', maxWidth: '580px', margin: '0 auto', lineHeight: 1.6 }}>
              {form.description}
            </p>
          </div>

          <div
            style={{
              backgroundColor: 'var(--color-primary-chocolate)',
              color: '#fff',
              borderRadius: '16px',
              padding: '2.5rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '2rem',
            }}
          >
            <div>
              <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.15em', color: 'var(--color-warm-accent-light)', fontWeight: 800 }}>
                {form.conciergeEyebrow}
              </span>
              <h3 style={{ fontSize: '1.4rem', color: '#fff', margin: '6px 0 10px' }}>
                {form.conciergeTitle}
              </h3>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                {form.conciergeDescription}
              </p>
              <div style={{ backgroundColor: 'rgba(255,255,255,0.08)', padding: '12px', borderRadius: '8px', fontSize: '12px', color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>
                {form.corporateNotice}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', fontSize: '13px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <Phone size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <strong style={{ display: 'block', color: '#fff' }}>Customer Helpline</strong>
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>{form.helplinePhone}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <Mail size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <strong style={{ display: 'block', color: '#fff' }}>Electronic Mail Desk</strong>
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>{form.officialEmail}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <MapPin size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <strong style={{ display: 'block', color: '#fff' }}>Atelier &amp; Registered Venue</strong>
                  <span style={{ color: 'rgba(255,255,255,0.75)', lineHeight: 1.5 }}>{form.businessAddress}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <Clock size={18} color="var(--color-warm-accent-light)" style={{ flexShrink: 0, marginTop: '3px' }} />
                <div>
                  <strong style={{ display: 'block', color: '#fff' }}>Operating Hours</strong>
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>{form.operatingHours}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Contact Us Content"
        message="Are you sure you want to discard your changes and revert to the saved contact details?"
        confirmText="Revert Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(contactContent)));
          setErrors({});
          setIsResetConfirmOpen(false);
          addToast('Contact details reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
