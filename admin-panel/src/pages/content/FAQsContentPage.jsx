import { useState, useMemo } from 'react';
import adminApi from '../../services/api';
import {
  HelpCircle,
  Plus,
  Search,
  Edit2,
  Trash2,
  ChevronUp,
  ChevronDown,
  Layers,
  CheckCircle2,
  AlertCircle,
  Eye,
  Filter,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { useAdmin } from '../../context/AdminContext';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StatusBadge from '../../components/common/StatusBadge';
import EmptyState from '../../components/common/EmptyState';

const DEFAULT_CATEGORIES = [
  'Executive Briefcases & Laptop Bags',
  'Ergonomic Backpacks & Travel Bags',
  'Shipping, Delivery & Tracking',
  'Returns, Exchanges & Warranty Draft',
];

export default function FAQsContentPage() {
  const { faqs, addFAQ, updateFAQ, deleteFAQ, reorderFAQs } = useData();
  const { addToast } = useAdmin();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal form
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFAQ, setEditingFAQ] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const initialFormState = {
    category: DEFAULT_CATEGORIES[0],
    question: '',
    answer: '',
    status: 'active',
  };
  const [formData, setFormData] = useState(initialFormState);
  const [formError, setFormError] = useState('');

  // Accordion preview state
  const [openFaqIds, setOpenFaqIds] = useState({ [faqs[0]?.id]: true });
  const [activeViewTab, setActiveViewTab] = useState('list'); // 'list' | 'preview'

  // Categories list
  const allCategories = useMemo(() => {
    const set = new Set([...DEFAULT_CATEGORIES, ...faqs.map((f) => f.category).filter(Boolean)]);
    return Array.from(set);
  }, [faqs]);

  // Filtered FAQs
  const filteredFAQs = useMemo(() => {
    return faqs
      .filter((item) => {
        const matchesSearch =
          item.question.toLowerCase().includes(search.toLowerCase()) ||
          item.answer.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
        const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
        return matchesSearch && matchesCategory && matchesStatus;
      })
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [faqs, search, categoryFilter, statusFilter]);

  const handleOpenCreate = () => {
    setEditingFAQ(null);
    setFormData(initialFormState);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (faq) => {
    setEditingFAQ(faq);
    setFormData({
      category: faq.category,
      question: faq.question,
      answer: faq.answer,
      status: faq.status || 'active',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.question.trim()) {
      setFormError('Please enter a question.');
      return;
    }
    if (!formData.answer.trim()) {
      setFormError('Please enter the corresponding answer.');
      return;
    }

    if (isSaving) return;
    setIsSaving(true);

    try {
      let newFaqs;
      if (editingFAQ) {
        updateFAQ(editingFAQ.id, formData);
        newFaqs = faqs.map((f) => (f.id === editingFAQ.id ? { ...f, ...formData } : f));
      } else {
        const newFaq = { ...formData, id: `faq-${Date.now()}`, order: faqs.length + 1, status: formData.status || 'active' };
        newFaqs = [...faqs, newFaq];
        addFAQ(formData);
      }
      await adminApi.content.update('faqs', { data: newFaqs });
      addToast(editingFAQ ? 'FAQ updated successfully.' : 'New FAQ created.', 'success');
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to save FAQ. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;
    try {
      const newFaqs = faqs.filter((f) => f.id !== deleteConfirmId);
      await adminApi.content.update('faqs', { data: newFaqs });
      deleteFAQ(deleteConfirmId);
      addToast('FAQ deleted.', 'info');
    } catch (err) {
      addToast(err.message || 'Failed to delete FAQ.', 'error');
    } finally {
      setDeleteConfirmId(null);
    }
  };

  const handleMove = async (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= filteredFAQs.length) return;
    const reordered = [...faqs];
    const itemA = filteredFAQs[index];
    const itemB = filteredFAQs[target];
    const idxA = reordered.findIndex((f) => f.id === itemA.id);
    const idxB = reordered.findIndex((f) => f.id === itemB.id);
    const temp = reordered[idxA];
    reordered[idxA] = reordered[idxB];
    reordered[idxB] = temp;
    reorderFAQs(reordered);
    try {
      await adminApi.content.update('faqs', { data: reordered });
    } catch (err) {
      addToast('Reorder saved locally but failed to sync to backend.', 'error');
    }
  };

  const toggleAccordion = (id) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="management-page">
      {/* Header */}
      <div className="content-page-header">
        <div className="content-page-meta">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <HelpCircle size={20} color="var(--color-warm-accent)" />
            <h1 className="content-page-title">Frequently Asked Questions (FAQ) Management</h1>
          </div>
          <div className="content-page-subtitle">
            <span>Manage customer self-serve knowledge base, product care queries, warranty clauses, and courier timelines.</span>
            <span>•</span>
            <span>Total: {faqs.length} FAQs</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="content-view-toggle">
            <button
              type="button"
              className={`content-view-btn ${activeViewTab === 'list' ? 'active' : ''}`}
              onClick={() => setActiveViewTab('list')}
            >
              <Layers size={14} />
              <span>List Management</span>
            </button>
            <button
              type="button"
              className={`content-view-btn ${activeViewTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveViewTab('preview')}
            >
              <Eye size={14} />
              <span>Accordion Preview</span>
            </button>
          </div>

          <button type="button" className="btn btn-accent btn-sm" onClick={handleOpenCreate}>
            <Plus size={14} />
            <span>Add FAQ</span>
          </button>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className="management-toolbar">
        <div className="management-filters">
          <div className="search-input-wrapper" style={{ flex: '1 1 260px' }}>
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search questions or answers..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="search-input"
            />
          </div>

          <select
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories ({allCategories.length})</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Main View: List or Live Accordion Preview */}
      {activeViewTab === 'list' ? (
        filteredFAQs.length === 0 ? (
          <EmptyState
            title="No FAQs found"
            description="No question matches your search term or active filters."
            actionText="Add First FAQ"
            onAction={handleOpenCreate}
          />
        ) : (
          <div className="table-responsive">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th>Question &amp; Answer</th>
                  <th style={{ width: '220px' }}>Category</th>
                  <th style={{ width: '100px' }}>Status</th>
                  <th style={{ width: '120px', textAlign: 'center' }}>Reorder</th>
                  <th style={{ width: '100px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFAQs.map((item, idx) => (
                  <tr key={item.id}>
                    <td style={{ color: 'var(--color-text-muted)', fontSize: '12px' }}>
                      {item.order || idx + 1}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--color-primary-chocolate)', marginBottom: '4px' }}>
                        {item.question}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-text-secondary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          lineHeight: 1.45,
                        }}
                      >
                        {item.answer}
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: '11px',
                          backgroundColor: 'var(--color-cream-surface)',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          border: '1px solid var(--color-border)',
                          fontWeight: 500,
                        }}
                      >
                        {item.category}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', gap: '2px' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                          title="Move Up"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          disabled={idx === filteredFAQs.length - 1}
                          onClick={() => handleMove(idx, 1)}
                          title="Move Down"
                        >
                          <ChevronDown size={14} />
                        </button>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => handleOpenEdit(item)}
                          title="Edit FAQ"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => setDeleteConfirmId(item.id)}
                          title="Delete FAQ"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        /* Accordion Live Preview View */
        <div style={{ maxWidth: '820px', margin: '0 auto', backgroundColor: '#fff', padding: '2.5rem', borderRadius: '16px', border: '1px solid var(--color-border)', boxShadow: 'var(--shadow-md)' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--color-warm-accent)', fontWeight: 800 }}>
              Help Center &amp; Knowledge Base
            </span>
            <h2 style={{ fontSize: '1.8rem', color: 'var(--color-primary-chocolate)', margin: '6px 0 10px' }}>
              Frequently Asked Questions
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', maxWidth: '560px', margin: '0 auto' }}>
              Customer-facing preview of your accordion questions and answers.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {allCategories.map((cat) => {
              const catFaqs = faqs.filter((f) => f.category === cat && f.status === 'active');
              if (catFaqs.length === 0) return null;

              return (
                <div key={cat}>
                  <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-primary-chocolate)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {cat}
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {catFaqs.map((faq) => {
                      const isOpen = !!openFaqIds[faq.id];
                      return (
                        <div key={faq.id} className="faq-accordion-item">
                          <div className="faq-accordion-header" onClick={() => toggleAccordion(faq.id)}>
                            <span>{faq.question}</span>
                            <ChevronDown
                              size={16}
                              style={{
                                transform: isOpen ? 'rotate(180deg)' : 'none',
                                transition: 'transform 0.2s ease',
                              }}
                            />
                          </div>
                          {isOpen && (
                            <div className="faq-accordion-body">
                              {faq.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Form */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingFAQ ? 'Edit FAQ Item' : 'Add New FAQ Item'}
        size="md"
      >
        <form onSubmit={handleFormSubmit}>
          {formError && (
            <div
              style={{
                backgroundColor: 'var(--color-danger-bg)',
                color: 'var(--color-danger)',
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '13px',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label required">Knowledge Category</label>
            <select
              className="form-select"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              {allCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label required">Question</label>
            <input
              type="text"
              className="form-input"
              value={formData.question}
              onChange={(e) => setFormData({ ...formData, question: e.target.value })}
              placeholder="e.g. What laptop screen sizes do your briefcases accommodate?"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label required">Answer</label>
            <textarea
              className="form-textarea"
              rows={4}
              value={formData.answer}
              onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
              placeholder="Provide a comprehensive and clear explanation for customer clarity."
            />
          </div>

          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <option value="active">Active (Visible)</option>
              <option value="inactive">Inactive (Hidden)</option>
            </select>
          </div>

          <div className="modal-actions" style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-accent btn-sm">
              {editingFAQ ? 'Update FAQ' : 'Save FAQ'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirmId}
        title="Delete FAQ"
        message="Are you sure you want to delete this FAQ? This action cannot be undone."
        confirmText="Delete FAQ"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
}
