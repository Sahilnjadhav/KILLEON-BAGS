import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';

const ICONS = {
  success: CheckCircle,
  error:   AlertCircle,
  warning: AlertTriangle,
  info:    Info,
};

export default function ToastContainer() {
  const { toasts, removeToast } = useAdmin();

  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="false">
      {toasts.map(toast => {
        const Icon = ICONS[toast.type] || Info;
        return (
          <div
            key={toast.id}
            className={`toast toast-${toast.type}`}
            role="alert"
          >
            <Icon size={16} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, fontSize: 'var(--font-size-sm)' }}>{toast.message}</span>
            <button
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              style={{ color: 'rgba(255,255,255,0.6)', padding: '2px', display: 'flex', alignItems: 'center' }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
