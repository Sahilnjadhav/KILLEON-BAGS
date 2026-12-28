import { useState, useMemo } from 'react';
import {
  Home,
  Save,
  RotateCcw,
  Eye,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Briefcase,
  Layers,
  Package,
  Award,
  ChevronUp,
  ChevronDown,
  Plus,
  Trash2,
  ExternalLink,
  Shield,
  Truck,
  RotateCcw as ReturnIcon,
  Upload,
} from 'lucide-react';
import adminApi from '../../services/api';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';

export default function HomepageContentPage() {
  const {
    homepageContent,
    updateHomepageContent,
    categories,
    products,
    resetAllData,
  } = useData();
  const { addToast } = useAdmin();

  // Local draft state
  const [form, setForm] = useState(() => JSON.parse(JSON.stringify(homepageContent)));
  const [activeTab, setActiveTab] = useState('sections'); // 'sections' | 'preview'
  const [activeSection, setActiveSection] = useState('hero');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingPromo, setUploadingPromo] = useState(false);

  // Synchronize when homepageContent changes from outside
  const hasChanges = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(homepageContent);
  }, [form, homepageContent]);

  // Handle Save — persists to MongoDB first, then updates local state
  const [isSaving, setIsSaving] = useState(false);
  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await adminApi.content.update('homepage', { data: form });
      updateHomepageContent(form);
      addToast('Homepage content published successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to publish homepage content. Please try again.', 'error');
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
          hero: {
            ...prev.hero,
            heroImage: url,
            heroImagePublicId: publicId,
          },
        }));
        addToast('Hero showcase image uploaded to Cloudinary!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Image upload failed.', 'error');
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handlePromoImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.type)) {
      addToast('Please select a valid image file (JPG, PNG, WebP).', 'error');
      return;
    }

    setUploadingPromo(true);
    try {
      const res = await adminApi.upload.single(file, 'killeon-bags/website-content');
      if (res && (res.url || res.image?.url)) {
        const url = res.url || res.image.url;
        const publicId = res.publicId || res.image?.publicId || '';
        setForm((prev) => ({
          ...prev,
          promoBanner: {
            ...prev.promoBanner,
            image: url,
            imagePublicId: publicId,
          },
        }));
        addToast('Promotional banner image uploaded to Cloudinary!', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Banner upload failed.', 'error');
    } finally {
      setUploadingPromo(false);
      e.target.value = '';
    }
  };

  // Section visibility toggle
  const toggleSectionEnabled = (sectionKey) => {
    setForm((prev) => ({
      ...prev,
      [sectionKey]: {
        ...prev[sectionKey],
        enabled: !prev[sectionKey]?.enabled,
      },
    }));
  };

  // Move section in ordering
  const moveSectionOrder = (index, direction) => {
    const newOrder = [...form.sectionOrder];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= newOrder.length) return;
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;
    setForm((prev) => ({ ...prev, sectionOrder: newOrder }));
  };

  // Trust stat updater
  const updateTrustStat = (index, field, value) => {
    setForm((prev) => {
      const stats = [...prev.hero.trustStats];
      stats[index] = { ...stats[index], [field]: value };
      return { ...prev, hero: { ...prev.hero, trustStats: stats } };
    });
  };

  // Brand pillar updater
  const updatePillar = (index, field, value) => {
    setForm((prev) => {
      const pillars = [...prev.benefitsSection.pillars];
      pillars[index] = { ...pillars[index], [field]: value };
      return {
        ...prev,
        benefitsSection: { ...prev.benefitsSection, pillars },
      };
    });
  };

  // Toggle category inclusion in homepage
  const toggleCategorySlug = (slug) => {
    setForm((prev) => {
      const current = prev.categoriesSection.categorySlugs || [];
      const updated = current.includes(slug)
        ? current.filter((s) => s !== slug)
        : [...current, slug];
      return {
        ...prev,
        categoriesSection: { ...prev.categoriesSection, categorySlugs: updated },
      };
    });
  };

  // Toggle product inclusion in featured
  const toggleFeaturedProduct = (productId) => {
    setForm((prev) => {
      const current = prev.featuredSection.selectedProductIds || [];
      const updated = current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId];
      return {
        ...prev,
        featuredSection: { ...prev.featuredSection, selectedProductIds: updated },
      };
    });
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Home size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Homepage Content Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage customer homepage hero, featured collections, banner promotions, and trust proof.</span>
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
              className={`content-view-btn ${activeTab === 'sections' ? 'active' : ''}`}
              onClick={() => setActiveTab('sections')}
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
              <span>Live Website Preview</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsResetConfirmOpen(true)}
            title="Reset changes back to saved"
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

      {/* Main Container */}
      {activeTab === 'sections' ? (
        <div className="content-split-layout with-preview">
          {/* Left: Section Accordions & Fields */}
          <div>
            {/* Navigation Tabs for Sections */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                overflowX: 'auto',
                paddingBottom: '12px',
                marginBottom: '1rem',
              }}
            >
              {[
                { id: 'hero', label: '1. Hero Banner' },
                { id: 'ethos', label: '2. Brand Ethos' },
                { id: 'categories', label: '3. Categories' },
                { id: 'featured', label: '4. Featured Bags' },
                { id: 'promoBanner', label: '5. Promo Capsule' },
                { id: 'benefits', label: '6. Trust Pillars' },
                { id: 'order', label: '7. Section Order' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '12px',
                    fontWeight: activeSection === tab.id ? 700 : 500,
                    backgroundColor: activeSection === tab.id ? 'var(--color-primary-chocolate)' : 'var(--color-white)',
                    color: activeSection === tab.id ? 'var(--color-white)' : 'var(--color-text-secondary)',
                    border: '1px solid var(--color-border)',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* SECTION 1: HERO */}
            {activeSection === 'hero' && (
              <div className="form-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 className="form-section-title">Hero Section Configuration</h3>
                    <p className="form-section-desc">The primary executive carry headline and showcase presented above the fold.</p>
                  </div>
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

                <div className="form-group">
                  <label className="form-label">Eyebrow Badge Tag</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.hero.badgeText}
                    onChange={(e) => setForm({ ...form, hero: { ...form.hero, badgeText: e.target.value } })}
                    placeholder="e.g. EXECUTIVE & TECH CARRY GEAR 2026"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Hero Main Heading</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.hero.heading}
                    onChange={(e) => setForm({ ...form, hero: { ...form.hero, heading: e.target.value } })}
                    placeholder="Engineered for Modern Executives & Nomads."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Hero Description Subtext</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={form.hero.description}
                    onChange={(e) => setForm({ ...form, hero: { ...form.hero, description: e.target.value } })}
                  />
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Primary Call to Action (Text)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.hero.primaryCtaText}
                      onChange={(e) => setForm({ ...form, hero: { ...form.hero, primaryCtaText: e.target.value } })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Primary CTA Destination</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.hero.primaryCtaLink}
                      onChange={(e) => setForm({ ...form, hero: { ...form.hero, primaryCtaLink: e.target.value } })}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Secondary CTA (Text)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.hero.secondaryCtaText}
                      onChange={(e) => setForm({ ...form, hero: { ...form.hero, secondaryCtaText: e.target.value } })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Secondary CTA Destination</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.hero.secondaryCtaLink}
                      onChange={(e) => setForm({ ...form, hero: { ...form.hero, secondaryCtaLink: e.target.value } })}
                    />
                  </div>
                </div>

                <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
                  <h4 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px', color: 'var(--color-primary-chocolate)' }}>
                    Flagship Image Showcase Card
                  </h4>
                  <div className="form-group">
                    <label className="form-label">Showcase Image (Uploads to Cloudinary)</label>
                    <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
                      {form.hero.heroImage ? (
                        <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                          <img
                            src={form.hero.heroImage}
                            alt="Hero Showcase"
                            className="image-preview-img"
                            style={{ width: 140, height: 90, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                          />
                          <button
                            type="button"
                            className="image-preview-remove"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                hero: { ...prev.hero, heroImage: '', heroImagePublicId: '' },
                              }))
                            }
                            title="Remove image"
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
                            {uploadingHero ? 'Uploading to Cloudinary...' : 'Upload hero showcase photo'}
                          </div>
                          <div className="form-helper">PNG, JPG, WebP up to 5MB</div>
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label">Flagship Card Tag</label>
                      <input
                        type="text"
                        className="form-input"
                        value={form.hero.flagshipTag}
                        onChange={(e) => setForm({ ...form, hero: { ...form.hero, flagshipTag: e.target.value } })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Flagship Title</label>
                      <input
                        type="text"
                        className="form-input"
                        value={form.hero.flagshipTitle}
                        onChange={(e) => setForm({ ...form, hero: { ...form.hero, flagshipTitle: e.target.value } })}
                      />
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: '1.25rem', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
                  <h4 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px', color: 'var(--color-primary-chocolate)' }}>
                    Three Trust Metrics Proof Points
                  </h4>
                  <div className="form-grid-3">
                    {form.hero.trustStats.map((stat, idx) => (
                      <div key={stat.id || idx} style={{ backgroundColor: 'var(--color-cream-bg)', padding: '10px', borderRadius: '4px' }}>
                        <input
                          type="text"
                          className="form-input"
                          style={{ fontWeight: 700, marginBottom: '4px' }}
                          value={stat.value}
                          onChange={(e) => updateTrustStat(idx, 'value', e.target.value)}
                        />
                        <input
                          type="text"
                          className="form-input"
                          style={{ fontSize: '11px' }}
                          value={stat.label}
                          onChange={(e) => updateTrustStat(idx, 'label', e.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: ETHOS */}
            {activeSection === 'ethos' && (
              <div className="form-section">
                <h3 className="form-section-title">Brand Ethos & Philosophy</h3>
                <p className="form-section-desc">The core brand proposition banner positioned immediately below the hero.</p>

                <div className="form-group">
                  <label className="form-label">Eyebrow Title</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.ethos.eyebrow}
                    onChange={(e) => setForm({ ...form, ethos: { ...form.ethos, eyebrow: e.target.value } })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Ethos Statement</label>
                  <textarea
                    className="form-textarea"
                    rows={4}
                    value={form.ethos.text}
                    onChange={(e) => setForm({ ...form, ethos: { ...form.ethos, text: e.target.value } })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Quality Badges (Comma-separated)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.ethos.badges.join(', ')}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        ethos: {
                          ...form.ethos,
                          badges: e.target.value.split(',').map((b) => b.trim()).filter(Boolean),
                        },
                      })
                    }
                  />
                  <span className="form-helper">Enter badges like "YKK Zippers, Water-Repellent, Ergonomic Back"</span>
                </div>
              </div>
            )}

            {/* SECTION 3: CATEGORIES */}
            {activeSection === 'categories' && (
              <div className="form-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 className="form-section-title">Shop by Bag Category</h3>
                    <p className="form-section-desc">Manage the headline copy and select which category cards to show on the homepage.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={form.categoriesSection.enabled}
                      onChange={() => toggleSectionEnabled('categoriesSection')}
                    />
                    <span className="toggle-track" />
                    <span className="toggle-label">{form.categoriesSection.enabled ? 'Enabled' : 'Hidden'}</span>
                  </label>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Section Subtitle</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.categoriesSection.subtitle}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          categoriesSection: { ...form.categoriesSection, subtitle: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Section Title</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.categoriesSection.title}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          categoriesSection: { ...form.categoriesSection, title: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Description Text</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={form.categoriesSection.description}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        categoriesSection: { ...form.categoriesSection, description: e.target.value },
                      })
                    }
                  />
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <label className="form-label">Select Categories to Display ({form.categoriesSection.categorySlugs?.length || 0} active)</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '8px' }}>
                    {categories.map((cat) => {
                      const isSelected = form.categoriesSection.categorySlugs?.includes(cat.slug);
                      return (
                        <div
                          key={cat.id}
                          onClick={() => toggleCategorySlug(cat.slug)}
                          style={{
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            border: `1px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                            backgroundColor: isSelected ? 'var(--color-cream-surface)' : 'var(--color-white)',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '12px',
                            fontWeight: isSelected ? 600 : 400,
                          }}
                        >
                          <input type="checkbox" checked={isSelected} readOnly />
                          <span>{cat.name}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 4: FEATURED PRODUCTS */}
            {activeSection === 'featured' && (
              <div className="form-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 className="form-section-title">Featured Bags &amp; Briefcases</h3>
                    <p className="form-section-desc">Pick specific catalog bags to highlight in the curated Editor's Choice section.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={form.featuredSection.enabled}
                      onChange={() => toggleSectionEnabled('featuredSection')}
                    />
                    <span className="toggle-track" />
                    <span className="toggle-label">{form.featuredSection.enabled ? 'Enabled' : 'Hidden'}</span>
                  </label>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Section Subtitle</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.featuredSection.subtitle}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          featuredSection: { ...form.featuredSection, subtitle: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Section Title</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.featuredSection.title}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          featuredSection: { ...form.featuredSection, title: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                <div style={{ marginTop: '1rem' }}>
                  <label className="form-label">Select Featured Bags from Existing Products</label>
                  <div style={{ maxHeight: '280px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {products.map((prod) => {
                      const isSelected = form.featuredSection.selectedProductIds?.includes(prod.id);
                      return (
                        <div
                          key={prod.id}
                          onClick={() => toggleFeaturedProduct(prod.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            border: `1px solid ${isSelected ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                            backgroundColor: isSelected ? 'var(--color-cream-surface)' : 'var(--color-white)',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <input type="checkbox" checked={isSelected} readOnly />
                            {prod.images?.[0] && (
                              <img
                                src={prod.images[0]}
                                alt=""
                                style={{ width: '32px', height: '32px', borderRadius: '4px', objectFit: 'cover' }}
                              />
                            )}
                            <div>
                              <div style={{ fontSize: '13px', fontWeight: 600 }}>{prod.name}</div>
                              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                                {prod.categoryName || 'Bags'} • ₹{prod.price?.toLocaleString('en-IN')}
                              </div>
                            </div>
                          </div>
                          <span style={{ fontSize: '11px', color: isSelected ? 'var(--color-warm-accent)' : 'var(--color-text-muted)' }}>
                            {isSelected ? 'Featured' : 'Click to select'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 5: PROMO BANNER */}
            {activeSection === 'promoBanner' && (
              <div className="form-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 className="form-section-title">Capsule Promotional Banner</h3>
                    <p className="form-section-desc">Full-width highlight banner promoting seasonal capsule campaigns or coupon discount codes.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={form.promoBanner.enabled}
                      onChange={() => toggleSectionEnabled('promoBanner')}
                    />
                    <span className="toggle-track" />
                    <span className="toggle-label">{form.promoBanner.enabled ? 'Enabled' : 'Hidden'}</span>
                  </label>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Promotional Tag</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.promoBanner.tag}
                      onChange={(e) =>
                        setForm({ ...form, promoBanner: { ...form.promoBanner, tag: e.target.value } })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Coupon Code Voucher</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.promoBanner.couponCode}
                      onChange={(e) =>
                        setForm({ ...form, promoBanner: { ...form.promoBanner, couponCode: e.target.value } })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Banner Headline</label>
                  <input
                    type="text"
                    className="form-input"
                    value={form.promoBanner.title}
                    onChange={(e) =>
                      setForm({ ...form, promoBanner: { ...form.promoBanner, title: e.target.value } })
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Promotional Description</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={form.promoBanner.description}
                    onChange={(e) =>
                      setForm({ ...form, promoBanner: { ...form.promoBanner, description: e.target.value } })
                    }
                  />
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Button CTA Text</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.promoBanner.ctaText}
                      onChange={(e) =>
                        setForm({ ...form, promoBanner: { ...form.promoBanner, ctaText: e.target.value } })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Destination Link</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.promoBanner.ctaLink}
                      onChange={(e) =>
                        setForm({ ...form, promoBanner: { ...form.promoBanner, ctaLink: e.target.value } })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Banner Media Image (Uploads to Cloudinary)</label>
                  <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
                    {form.promoBanner.image ? (
                      <div className="image-preview-wrapper" style={{ position: 'relative' }}>
                        <img
                          src={form.promoBanner.image}
                          alt="Promo Banner"
                          className="image-preview-img"
                          style={{ width: 140, height: 90, objectFit: 'cover', borderRadius: 'var(--radius-sm)' }}
                        />
                        <button
                          type="button"
                          className="image-preview-remove"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              promoBanner: { ...prev.promoBanner, image: '', imagePublicId: '' },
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
                          onChange={handlePromoImageUpload}
                          disabled={uploadingPromo}
                        />
                        <Upload size={20} style={{ color: 'var(--color-warm-accent)', margin: '0 auto 4px' }} />
                        <div style={{ fontSize: 'var(--font-size-xs)' }}>
                          {uploadingPromo ? 'Uploading to Cloudinary...' : 'Upload promotional banner photo'}
                        </div>
                        <div className="form-helper">PNG, JPG, WebP up to 5MB</div>
                      </label>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 6: BENEFITS */}
            {activeSection === 'benefits' && (
              <div className="form-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 className="form-section-title">Brand Benefits &amp; Trust Pillars</h3>
                    <p className="form-section-desc">The four guarantee pillars shown at the bottom of the customer homepage.</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={form.benefitsSection.enabled}
                      onChange={() => toggleSectionEnabled('benefitsSection')}
                    />
                    <span className="toggle-track" />
                    <span className="toggle-label">{form.benefitsSection.enabled ? 'Enabled' : 'Hidden'}</span>
                  </label>
                </div>

                <div className="form-grid-2" style={{ marginBottom: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Subtitle</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.benefitsSection.subtitle}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          benefitsSection: { ...form.benefitsSection, subtitle: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Title</label>
                    <input
                      type="text"
                      className="form-input"
                      value={form.benefitsSection.title}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          benefitsSection: { ...form.benefitsSection, title: e.target.value },
                        })
                      }
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {form.benefitsSection.pillars.map((pillar, idx) => (
                    <div
                      key={pillar.id || idx}
                      style={{
                        padding: '12px',
                        backgroundColor: 'var(--color-cream-bg)',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      <div className="form-group" style={{ marginBottom: '8px' }}>
                        <label className="form-label">Pillar {idx + 1} Title</label>
                        <input
                          type="text"
                          className="form-input"
                          value={pillar.title}
                          onChange={(e) => updatePillar(idx, 'title', e.target.value)}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Description</label>
                        <textarea
                          className="form-textarea"
                          rows={2}
                          value={pillar.description}
                          onChange={(e) => updatePillar(idx, 'description', e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 7: ORDER */}
            {activeSection === 'order' && (
              <div className="form-section">
                <h3 className="form-section-title">Homepage Section Ordering &amp; Visibility</h3>
                <p className="form-section-desc">Reorder sections up and down to customize customer browsing flow.</p>

                <div className="item-card-list">
                  {form.sectionOrder.map((sec, idx) => (
                    <div key={sec.id} className="item-card-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-muted)', width: '20px' }}>
                          #{idx + 1}
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-primary-chocolate)' }}>
                          {sec.name}
                        </span>
                      </div>

                      <div className="item-card-actions">
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === 0}
                          onClick={() => moveSectionOrder(idx, -1)}
                          title="Move Up"
                        >
                          <ChevronUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === form.sectionOrder.length - 1}
                          onClick={() => moveSectionOrder(idx, 1)}
                          title="Move Down"
                        >
                          <ChevronDown size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Interactive Mini-Preview */}
          <div className="content-preview-pane">
            <div className="content-preview-header">
              <span>Live Website Mockup</span>
              <span style={{ color: 'var(--color-warm-accent)', fontWeight: 700 }}>Real-time</span>
            </div>

            <div className="customer-sim-box">
              <div className="customer-sim-navbar">
                <span className="customer-sim-brand">KILLEON BAGS</span>
                <span style={{ opacity: 0.8 }}>Storefront Preview</span>
              </div>

              {/* Simulated Hero */}
              <div className="customer-sim-hero">
                <div className="customer-sim-hero-badge">
                  <Sparkles size={10} />
                  <span>{form.hero.badgeText}</span>
                </div>
                <div className="customer-sim-hero-title">{form.hero.heading}</div>
                <div className="customer-sim-hero-desc">{form.hero.description}</div>
                <div className="customer-sim-cta-row">
                  <span className="customer-sim-btn-primary">
                    {form.hero.primaryCtaText} <ArrowRight size={12} />
                  </span>
                  <span className="customer-sim-btn-secondary">
                    {form.hero.secondaryCtaText}
                  </span>
                </div>

                {/* Simulated trust numbers */}
                <div style={{ display: 'flex', gap: '16px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                  {form.hero.trustStats.map((s, i) => (
                    <div key={i}>
                      <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--color-warm-accent-light)' }}>{s.value}</div>
                      <div style={{ fontSize: '9px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Simulated Ethos */}
              <div style={{ padding: '14px', backgroundColor: '#fff', borderBottom: '1px solid #eee' }}>
                <span style={{ fontSize: '9px', fontWeight: 700, color: 'var(--color-warm-accent)', textTransform: 'uppercase' }}>
                  {form.ethos.eyebrow}
                </span>
                <p style={{ fontSize: '11px', color: '#444', margin: '4px 0 8px', lineHeight: 1.4 }}>
                  {form.ethos.text}
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {form.ethos.badges.map((b, i) => (
                    <span key={i} style={{ fontSize: '10px', backgroundColor: '#F8F4EE', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                      ✓ {b}
                    </span>
                  ))}
                </div>
              </div>

              {/* Simulated Promo Banner */}
              {form.promoBanner.enabled && (
                <div style={{ padding: '14px', backgroundColor: 'var(--color-primary-chocolate)', color: '#fff' }}>
                  <span style={{ fontSize: '9px', backgroundColor: 'var(--color-warm-accent)', color: '#fff', padding: '2px 6px', borderRadius: '3px', fontWeight: 700 }}>
                    {form.promoBanner.tag}
                  </span>
                  <div style={{ fontSize: '13px', fontWeight: 700, margin: '6px 0 4px' }}>
                    {form.promoBanner.title}
                  </div>
                  <div style={{ fontSize: '10px', opacity: 0.85, marginBottom: '8px' }}>
                    {form.promoBanner.description}
                  </div>
                  <div style={{ display: 'inline-block', fontSize: '10px', border: '1px dashed #fff', padding: '3px 8px', borderRadius: '3px' }}>
                    Code: <strong>{form.promoBanner.couponCode}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Full Live Preview Tab */
        <div className="customer-sim-box" style={{ maxWidth: '960px', margin: '0 auto', boxShadow: 'var(--shadow-lg)' }}>
          <div className="customer-sim-navbar">
            <span className="customer-sim-brand">KILLEON BAGS • FULL STOREFRONT PREVIEW</span>
            <span>{form.status.toUpperCase()}</span>
          </div>

          {/* Hero */}
          <div className="customer-sim-hero" style={{ padding: '3.5rem 2.5rem' }}>
            <div className="customer-sim-hero-badge">
              <Sparkles size={12} />
              <span>{form.hero.badgeText}</span>
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 800, color: '#fff', marginBottom: '1rem', lineHeight: 1.15 }}>
              {form.hero.heading}
            </h2>
            <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.8)', maxWidth: '580px', marginBottom: '1.5rem', lineHeight: 1.6 }}>
              {form.hero.description}
            </p>
            <div className="customer-sim-cta-row">
              <span className="customer-sim-btn-primary" style={{ padding: '10px 22px', fontSize: '14px' }}>
                {form.hero.primaryCtaText} <ArrowRight size={14} />
              </span>
              <span className="customer-sim-btn-secondary" style={{ padding: '10px 22px', fontSize: '14px' }}>
                {form.hero.secondaryCtaText}
              </span>
            </div>
          </div>

          {/* Brand Ethos */}
          <div style={{ padding: '2rem', backgroundColor: '#fff', borderBottom: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-warm-accent)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              {form.ethos.eyebrow}
            </span>
            <p style={{ fontSize: '16px', color: 'var(--color-primary-chocolate)', fontWeight: 600, margin: '8px 0 16px', lineHeight: 1.6 }}>
              {form.ethos.text}
            </p>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {form.ethos.badges.map((b, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
                  <CheckCircle2 size={16} color="var(--color-warm-accent)" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Promo Banner */}
          {form.promoBanner.enabled && (
            <div style={{ margin: '2rem', backgroundColor: 'var(--color-primary-chocolate)', color: '#fff', borderRadius: '12px', padding: '2rem' }}>
              <span style={{ backgroundColor: 'var(--color-warm-accent)', color: '#fff', padding: '4px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
                {form.promoBanner.tag}
              </span>
              <h3 style={{ fontSize: '1.6rem', color: '#fff', margin: '12px 0 8px' }}>
                {form.promoBanner.title}
              </h3>
              <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '14px', maxWidth: '520px', marginBottom: '16px' }}>
                {form.promoBanner.description}
              </p>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', border: '1px dashed rgba(255,255,255,0.4)', padding: '6px 14px', borderRadius: '4px' }}>
                <span>Code:</span>
                <strong style={{ letterSpacing: '0.08em' }}>{form.promoBanner.couponCode}</strong>
              </div>
            </div>
          )}

          {/* Pillars */}
          {form.benefitsSection.enabled && (
            <div style={{ padding: '2rem', backgroundColor: '#FAF7F2' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '11px', color: 'var(--color-warm-accent)', textTransform: 'uppercase', fontWeight: 700 }}>
                  {form.benefitsSection.subtitle}
                </span>
                <h3 style={{ fontSize: '1.4rem', color: 'var(--color-primary-chocolate)', margin: '4px 0' }}>
                  {form.benefitsSection.title}
                </h3>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                {form.benefitsSection.pillars.map((p, idx) => (
                  <div key={idx} style={{ backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', border: '1px solid var(--color-border)', textAlign: 'center' }}>
                    <h4 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px', color: 'var(--color-primary-chocolate)' }}>{p.title}</h4>
                    <p style={{ fontSize: '11px', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>{p.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Homepage Content to Default"
        message="Are you sure you want to revert all homepage modifications back to default seed content? Any unpublished changes will be lost."
        confirmText="Reset to Seed Data"
        cancelText="Cancel"
        variant="warning"
        onConfirm={() => {
          setForm(JSON.parse(JSON.stringify(homepageContent)));
          setIsResetConfirmOpen(false);
          addToast('Homepage draft reverted to last published version.', 'info');
        }}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
