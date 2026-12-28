import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function Toast() {
  const { toasts, removeToast } = useApp();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container" role="region" aria-label="Notifications">
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';

        return (
          <div
            key={toast.id}
            className={`toast-item ${isSuccess ? 'toast-success' : isError ? 'toast-error' : ''}`}
            role="alert"
          >
            {isSuccess ? (
              <CheckCircle2 size={18} color="#10B981" aria-hidden="true" />
            ) : isError ? (
              <AlertCircle size={18} color="#EF4444" aria-hidden="true" />
            ) : (
              <Info size={18} color="var(--color-warm-accent)" aria-hidden="true" />
            )}
            <span style={{ flex: 1 }}>{toast.message}</span>
            <button
              type="button"
              className="toast-close-btn"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
