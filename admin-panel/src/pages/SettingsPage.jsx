import { useState, useMemo } from 'react';
import {
  Settings,
  Save,
  RotateCcw,
  Store,
  Phone,
  Mail,
  MapPin,
  Clock,
  IndianRupee,
  ShieldAlert,
  Bell,
  Globe,
  CheckCircle2,
  AlertCircle,
  Upload,
} from 'lucide-react';
import adminApi from '../services/api';
import { useData } from '../context/DataContext';
import { useAdmin } from '../context/AdminContext';
import ConfirmDialog from '../components/common/ConfirmDialog';

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export default function SettingsPage() {
  const { settings, updateSettings, resetAllData } = useData();
  const { addToast } = useAdmin();

  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(settings)));
  const [errors, setErrors] = useState({});
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isFactoryResetConfirmOpen, setIsFactoryResetConfirmOpen] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(settings);
  }, [form, settings]);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'image/svg+xml'].includes(file.type)) {
      addToast('Please select a valid image file (PNG, JPG, WebP, SVG).', 'error');
      return;
    }

    setUploadingLogo(true);
    try {
      const res = await adminApi.upload.single(file, 'killeon-bags/branding');
      if (res && (res.url || res.image?.url)) {
        const url = res.url || res.image.url;
        const publicId = res.publicId || res.image?.publicId || '';
        setForm((prev) => ({
          ...prev,
          logoUrl: url,
          logoPublicId: publicId,
        }));
        addToast('Brand logo uploaded to Cloudinary!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Logo upload failed.', 'error');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const validate = () => {
    const errs = {};
    if (!form.brandName?.trim()) {
      errs.brandName = 'Brand name cannot be empty.';
    }
    if (form.supportEmail && !isValidEmail(form.supportEmail)) {
      errs.supportEmail = 'Please provide a valid support email address.';
    }
    if (form.freeShippingThreshold === '' || isNaN(form.freeShippingThreshold) || Number(form.freeShippingThreshold) < 0) {
      errs.freeShippingThreshold = 'Enter a valid non-negative free shipping threshold.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      addToast('Please fix the indicated validation errors.', 'error');
      return;
    }
    updateSettings(form);
    try {
      await adminApi.content.update('settings', { data: form });
    } catch (err) {
      console.warn('[Settings] Backend sync error:', err.message);
    }
    addToast('General store settings saved successfully!', 'success');
  };

  const handleFactoryReset = () => {
    resetAllData();
    setForm(JSON.parse(JSON.stringify(settings)));
    setIsFactoryResetConfirmOpen(false);
    addToast('All demo data and content restored to factory defaults.', 'info');
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">General Store Settings</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Configure brand identity, official customer care contacts, currency preferences, announcement banners, and store operating modes.</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsResetConfirmOpen(true)}
          >
            <RotateCcw size={14} />
            <span>Discard Changes</span>
          </button>

          <button
            type="button"
            className="btn btn-accent btn-sm"
            onClick={handleSave}
            disabled={!hasChanges}
          >
            <Save size={14} />
            <span>{hasChanges ? 'Save Settings' : 'Saved'}</span>
          </button>
        </div>
      </div>

      <div style={{ maxWidth: '920px' }}>
        {/* Brand Identity */}
        <div className="form-section">
          <h3 className="form-section-title">Brand Identity &amp; Positioning</h3>
          <p className="form-section-desc">Manage brand naming, descriptor tags, and atelier positionings.</p>

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label required">Brand Main Name</label>
              <input
                type="text"
                className={`form-input ${errors.brandName ? 'error' : ''}`}
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
              />
              {errors.brandName && <span className="form-error">{errors.brandName}</span>}
            </div>

            <div className="form-group">
              <label className="form-label">Brand Descriptor</label>
              <input
                type="text"
                className="form-input"
                value={form.brandDescriptor}
                onChange={(e) => setForm({ ...form, brandDescriptor: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Currency Symbol</label>
              <input
                type="text"
                className="form-input"
                value={`${form.currency} (${form.currencySymbol})`}
                disabled
                style={{ backgroundColor: 'var(--color-cream-bg)', cursor: 'not-allowed' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Brand Tagline</label>
            <input
              type="text"
              className="form-input"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Brand Logo Asset (Uploads to Cloudinary)</label>
            <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
              {form.logoUrl ? (
                <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                  <img
                    src={form.logoUrl}
                    alt="Brand Logo"
                    className="image-preview-img"
                    style={{ width: 140, height: 70, objectFit: 'contain', backgroundColor: 'var(--color-cream-bg)', borderRadius: 'var(--radius-sm)', padding: '6px' }}
                  />
                  <button
                    type="button"
                    className="image-preview-remove"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        logoUrl: '',
                        logoPublicId: '',
                      }))
                    }
                    title="Remove logo"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <label className="image-upload-box" style={{ flex: 1, cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/jpg,image/svg+xml"
                    style={{ display: 'none' }}
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                  />
                  <Upload size={20} style={{ color: 'var(--color-warm-accent)', margin: '0 auto 4px' }} />
                  <div style={{ fontSize: 'var(--font-size-xs)' }}>
                    {uploadingLogo ? 'Uploading to Cloudinary...' : 'Upload brand logo file'}
                  </div>
                  <div className="form-helper">PNG, JPG, WebP, or SVG (Cloudinary branding asset)</div>
                </label>
              )}
            </div>
          </div>
        </div>

        {/* Announcement Bar */}
        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 className="form-section-title">Customer Announcement Bar</h3>
              <p className="form-section-desc">The slim ribbon banner pinned to the very top of the customer storefront.</p>
            </div>
            <label className="toggle-switch">
              <input
                type="checkbox"
                checked={form.enableAnnouncementBar}
                onChange={(e) => setForm({ ...form, enableAnnouncementBar: e.target.checked })}
              />
              <span className="toggle-track" />
              <span className="toggle-label">{form.enableAnnouncementBar ? 'Bar Active' : 'Bar Hidden'}</span>
            </label>
          </div>

          {form.enableAnnouncementBar && (
            <div className="form-group">
              <label className="form-label">Announcement Banner Text</label>
              <input
                type="text"
                className="form-input"
                value={form.announcementBarText}
                onChange={(e) => setForm({ ...form, announcementBarText: e.target.value })}
              />
            </div>
          )}
        </div>

        {/* Official Customer Support Contacts */}
        <div className="form-section">
          <h3 className="form-section-title">Official Customer Support Contacts</h3>
          <p className="form-section-desc">The primary support contacts displayed in order emails, invoices, and help sections.</p>

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Customer Helpline Phone</label>
              <input
                type="text"
                className="form-input"
                value={form.supportPhone}
                onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">WhatsApp Concierge Desk</label>
              <input
                type="text"
                className="form-input"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Electronic Mail (Support)</label>
              <input
                type="email"
                className={`form-input ${errors.supportEmail ? 'error' : ''}`}
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
              />
              {errors.supportEmail && <span className="form-error">{errors.supportEmail}</span>}
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Operating Schedule &amp; Timings</label>
              <input
                type="text"
                className="form-input"
                value={form.operatingHours}
                onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Physical Atelier &amp; Registered Venue</label>
              <input
                type="text"
                className="form-input"
                value={form.businessAddress}
                onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Order & Store Configuration */}
        <div className="form-section">
          <h3 className="form-section-title">Store &amp; Order Policies</h3>
          <p className="form-section-desc">Storewide thresholds and payment preferences.</p>

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label">Minimum Order Value (₹)</label>
              <input
                type="number"
                className="form-input"
                value={form.minOrderValue}
                onChange={(e) => setForm({ ...form, minOrderValue: Number(e.target.value) })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Free Shipping Threshold (₹)</label>
              <input
                type="number"
                className="form-input"
                value={form.freeShippingThreshold}
                onChange={(e) => setForm({ ...form, freeShippingThreshold: Number(e.target.value) })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Cash on Delivery (COD)</label>
              <label className="toggle-switch" style={{ marginTop: '8px' }}>
                <input
                  type="checkbox"
                  checked={form.enableCod}
                  onChange={(e) => setForm({ ...form, enableCod: e.target.checked })}
                />
                <span className="toggle-track" />
                <span className="toggle-label">{form.enableCod ? 'Active' : 'Disabled'}</span>
              </label>
            </div>
          </div>

          <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: '13px', color: 'var(--color-primary-chocolate)' }}>Store Maintenance Mode</strong>
                <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', margin: '2px 0 0' }}>
                  When enabled, visitors see a scheduled maintenance notice across the storefront.
                </p>
              </div>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={form.maintenanceMode}
                  onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                />
                <span className="toggle-track" />
                <span className="toggle-label">{form.maintenanceMode ? 'Maintenance ON' : 'Store Live'}</span>
              </label>
            </div>
          </div>
        </div>

        {/* Social Media Accounts */}
        <div className="form-section">
          <h3 className="form-section-title">Official Social Media URLs</h3>
          <p className="form-section-desc">Social links synchronized across headers, footers, and emails.</p>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Instagram</label>
              <input
                type="text"
                className="form-input"
                value={form.socialLinks?.instagram || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    socialLinks: { ...form.socialLinks, instagram: e.target.value },
                  })
                }
              />
            </div>
            <div className="form-group">
              <label className="form-label">Facebook</label>
              <input
                type="text"
                className="form-input"
                value={form.socialLinks?.facebook || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    socialLinks: { ...form.socialLinks, facebook: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label">Twitter / X</label>
              <input
                type="text"
                className="form-input"
                value={form.socialLinks?.twitter || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    socialLinks: { ...form.socialLinks, twitter: e.target.value },
                  })
                }
              />
            </div>
            <div className="form-group">
              <label className="form-label">LinkedIn</label>
              <input
                type="text"
                className="form-input"
                value={form.socialLinks?.linkedin || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    socialLinks: { ...form.socialLinks, linkedin: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </div>

        {/* Data Architecture & Reset */}
        <div className="form-section" style={{ borderLeft: '3px solid var(--color-warning)' }}>
          <h3 className="form-section-title">System Data Administration</h3>
          <p className="form-section-desc">
            All current modifications are persisted in browser demo storage. Restoring factory defaults resets categories, products, variants, orders, QR cards, and content back to seed baseline.
          </p>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              Storage Key: <code>killeon_admin_data_part2_v1</code> (localStorage)
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ color: 'var(--color-danger)' }}
              onClick={() => setIsFactoryResetConfirmOpen(true)}
            >
              <RotateCcw size={14} />
              <span>Reset All Demo Data to Factory Seeds</span>
            </button>
          </div>
        </div>
      </div>

      {/* Discard changes dialog */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Discard Settings Changes"
        message="Are you sure you want to revert your unsaved settings?"
        confirmText="Discard Changes"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(settings)));
          setErrors({});
          setIsResetConfirmOpen(false);
          addToast('Settings reverted.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />

      {/* Factory reset dialog */}
      <ConfirmDialog
        isOpen={isFactoryResetConfirmOpen}
        title="Factory Reset All Admin Demo Data"
        message="This will reset all categories, products, inventory, orders, customers, stores, offers, QR codes, website content, and policies back to their original factory demo state. This action cannot be undone."
        confirmText="Reset Everything"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleFactoryReset}
        onCancel={() => setIsFactoryResetConfirmOpen(false)}
      />
    </div>
  );
}
