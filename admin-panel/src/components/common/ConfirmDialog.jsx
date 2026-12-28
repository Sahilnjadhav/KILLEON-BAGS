import { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

/**
 * Reusable confirmation dialog (danger actions).
 *
 * Props:
 *  - isOpen: boolean
 *  - title: string
 *  - description: string
 *  - confirmLabel: string (default "Confirm")
 *  - cancelLabel: string (default "Cancel")
 *  - onConfirm: () => void
 *  - onCancel: () => void
 *  - loading: boolean
 */
export default function ConfirmDialog({
  isOpen,
  title = 'Are you sure?',
  description = 'This action cannot be undone.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
}) {
  // Escape key support and body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onCancel?.();
      }
    }

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel?.(); }}
    >
      <div className="modal-box modal-box-sm">
        <div className="modal-body" style={{ textAlign: 'center' }}>
          <div className="confirm-dialog-icon">
            <AlertTriangle size={22} />
          </div>
          <div className="confirm-dialog-title" id="confirm-title">{title}</div>
          <p className="confirm-dialog-desc">{description}</p>
        </div>
        <div className="modal-footer" style={{ justifyContent: 'center' }}>
          <button
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
            id="confirm-cancel-btn"
          >
            {cancelLabel}
          </button>
          <button
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={loading}
            id="confirm-action-btn"
          >
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
