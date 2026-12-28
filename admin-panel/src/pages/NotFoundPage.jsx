import { Link } from 'react-router-dom';
import { LayoutDashboard, AlertCircle } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
      textAlign: 'center',
      padding: 'var(--space-2xl)',
    }}>
      <div style={{
        width: '72px', height: '72px',
        borderRadius: 'var(--radius-lg)',
        background: 'var(--color-error-bg)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto var(--space-xl)',
        color: 'var(--color-error)',
      }}>
        <AlertCircle size={32} strokeWidth={1.5} />
      </div>

      <div style={{
        fontFamily: 'var(--font-heading)',
        fontSize: '4rem',
        fontWeight: '800',
        color: 'var(--color-primary-chocolate)',
        letterSpacing: '-0.04em',
        lineHeight: 1,
        marginBottom: 'var(--space-sm)',
      }}>
        404
      </div>

      <h1 style={{
        fontFamily: 'var(--font-heading)',
        fontSize: 'var(--font-size-xl)',
        color: 'var(--color-text-primary)',
        marginBottom: 'var(--space-sm)',
      }}>
        Page Not Found
      </h1>

      <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-sm)', marginBottom: 'var(--space-xl)', maxWidth: '340px' }}>
        The page you're looking for doesn't exist or has been moved. Check the URL or navigate back to the dashboard.
      </p>

      <Link to="/dashboard" className="btn btn-primary" id="back-to-dashboard-btn">
        <LayoutDashboard size={16} />
        Back to Dashboard
      </Link>
    </div>
  );
}
