import React, { useState, useEffect, useRef } from 'react';
import { X, Eye, EyeOff, User, Mail, Phone, Lock, LogIn, UserPlus, AlertCircle, CheckCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { isValidEmail, isValidPhone } from '../../utils/validation';

/* ─── helpers ───────────────────────────────────────────────────── */
const EMPTY_LOGIN = { email: '', password: '' };
const EMPTY_REGISTER = { fullName: '', email: '', phone: '', password: '', confirmPassword: '' };

function FieldError({ id, msg }) {
  if (!msg) return null;
  return (
    <span
      id={id}
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        fontSize: '0.75rem',
        color: 'var(--color-error)',
        marginTop: '4px',
        fontWeight: 500,
      }}
    >
      <AlertCircle size={13} aria-hidden="true" /> {msg}
    </span>
  );
}

function FormField({
  label,
  id,
  type = 'text',
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  required = true,
  suffix,
  icon: Icon,
}) {
  const errorId = `${id}-error`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label
        htmlFor={id}
        style={{
          fontSize: '0.8125rem',
          fontWeight: 600,
          color: 'var(--color-text-primary)',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>
          {label}
          {required && <span style={{ color: 'var(--color-error)' }}> *</span>}
        </span>
        {!required && (
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontWeight: 400 }}>
            Optional
          </span>
        )}
      </label>

      <div style={{ position: 'relative' }}>
        {Icon && (
          <div
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
              pointerEvents: 'none',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Icon size={16} aria-hidden="true" />
          </div>
        )}

        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          style={{
            width: '100%',
            padding: `${suffix ? '0.65rem 2.6rem' : '0.65rem 0.875rem'}`,
            paddingLeft: Icon ? '2.5rem' : '0.875rem',
            border: `1px solid ${error ? 'var(--color-error)' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.875rem',
            backgroundColor: 'var(--color-white)',
            color: 'var(--color-text-primary)',
            boxSizing: 'border-box',
            outline: 'none',
            transition: 'border-color 0.15s, box-shadow 0.15s',
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          required={required}
        />

        {suffix && (
          <div
            style={{
              position: 'absolute',
              right: '10px',
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            {suffix}
          </div>
        )}
      </div>

      <FieldError id={errorId} msg={error} />
    </div>
  );
}

/* ─── Login Tab ─────────────────────────────────────────────────── */
function LoginForm({ onSuccess, onSwitchToRegister }) {
  const { login } = useAuth();
  const { addToast } = useApp();
  const [form, setForm] = useState(EMPTY_LOGIN);
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
    if (authError) setAuthError('');
  };

  const validate = () => {
    const errs = {};
    if (!form.email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!isValidEmail(form.email)) {
      errs.email = 'Please enter a valid email address.';
    }

    if (!form.password) {
      errs.password = 'Password is required.';
    } else if (form.password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setIsLoading(true);

    try {
      const user = await login({
        email: form.email.trim(),
        password: form.password,
      });

      setIsLoading(false);
      setSuccessMsg(`Welcome back, ${user.name}!`);
      addToast(`Welcome back, ${user.name}!`, 'success');

      setTimeout(() => {
        onSuccess?.();
      }, 500);
    } catch (err) {
      setIsLoading(false);
      setAuthError(err.message || 'Authentication failed. Please verify your credentials.');
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Notice */}
      <div
        style={{
          backgroundColor: 'var(--color-cream-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-sm)',
          padding: '0.75rem 0.875rem',
          fontSize: '0.75rem',
          color: 'var(--color-text-secondary)',
          lineHeight: 1.5,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
          <ShieldCheck size={14} color="var(--color-warm-accent)" />
          <span>Customer Sign In</span>
        </div>
        Sign in to access your orders, track shipments, and manage your saved delivery addresses.
      </div>

      {/* Auth Failure Banner */}
      {authError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            fontSize: '0.8125rem',
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            lineHeight: 1.4,
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>{authError}</div>
        </div>
      )}

      {/* Success Banner */}
      {successMsg && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.8125rem',
            color: 'var(--color-success)',
            backgroundColor: 'var(--color-success-bg)',
            border: '1px solid var(--color-success-border)',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            fontWeight: 600,
          }}
        >
          <CheckCircle size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      <FormField
        label="Email Address"
        id="login-email"
        type="email"
        value={form.email}
        onChange={set('email')}
        error={errors.email}
        placeholder="e.g. name@example.com"
        autoComplete="email"
        icon={Mail}
      />

      <FormField
        label="Password"
        id="login-password"
        type={showPw ? 'text' : 'password'}
        value={form.password}
        onChange={set('password')}
        error={errors.password}
        placeholder="Enter your account password"
        autoComplete="current-password"
        icon={Lock}
        suffix={
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? 'Hide password' : 'Show password'}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-muted)',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
            }}
          >
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
      />

      <button
        type="submit"
        disabled={isLoading || Boolean(successMsg)}
        style={{
          width: '100%',
          padding: '0.75rem',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: isLoading ? 'var(--color-medium-brown)' : 'var(--color-primary-chocolate)',
          color: '#fff',
          fontWeight: 700,
          fontSize: '0.9375rem',
          border: 'none',
          cursor: isLoading ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          transition: 'background-color 0.2s',
          marginTop: '0.25rem',
        }}
      >
        {isLoading ? (
          <>
            <span
              style={{
                width: '14px',
                height: '14px',
                border: '2px solid rgba(255,255,255,0.4)',
                borderTopColor: '#fff',
                borderRadius: '50%',
                animation: 'spin 0.6s linear infinite',
              }}
            />
            Signing In...
          </>
        ) : (
          <>
            <LogIn size={16} /> Sign In
          </>
        )}
      </button>

      <div style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
        Don't have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          style={{
            color: 'var(--color-warm-accent)',
            fontWeight: 700,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Create Customer Account
        </button>
      </div>
    </form>
  );
}

/* ─── Register Tab ──────────────────────────────────────────────── */
function RegisterForm({ onSuccess, onSwitchToLogin }) {
  const { register } = useAuth();
  const { addToast } = useApp();
  const [form, setForm] = useState(EMPTY_REGISTER);
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
    if (registerError) setRegisterError('');
  };

  const validate = () => {
    const errs = {};
    const trimmedName = form.fullName.trim();
    if (!trimmedName) {
      errs.fullName = 'Full name is required.';
    } else if (trimmedName.length < 2) {
      errs.fullName = 'Full name must be at least 2 characters.';
    }

    if (!form.email.trim()) {
      errs.email = 'Email address is required.';
    } else if (!isValidEmail(form.email)) {
      errs.email = 'Please enter a valid email address.';
    }

    if (form.phone && form.phone.trim()) {
      const cleanPhone = form.phone.replace(/\D/g, '');
      if (!isValidPhone(cleanPhone)) {
        errs.phone = 'Please enter a valid 10-digit Indian mobile number.';
      }
    }

    if (!form.password) {
      errs.password = 'Please create a password.';
    } else if (form.password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }

    if (!form.confirmPassword) {
      errs.confirmPassword = 'Please confirm your password.';
    } else if (form.password !== form.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setRegisterError('');
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setIsLoading(true);

    try {
      const user = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone ? form.phone.trim() : '',
        password: form.password,
      });

      setIsLoading(false);
      setSuccessMsg(`Welcome to KILLEON, ${user.name}!`);
      addToast(`Account created successfully! Welcome, ${user.name}.`, 'success');

      setTimeout(() => {
        onSuccess?.();
      }, 500);
    } catch (err) {
      setIsLoading(false);
      setRegisterError(err.message || 'Registration failed. Please try a different email address.');
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Registration Notice */}
      <div
        style={{
          backgroundColor: 'var(--color-cream-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-sm)',
          padding: '0.75rem 0.875rem',
          fontSize: '0.75rem',
          color: 'var(--color-text-secondary)',
          lineHeight: 1.5,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
          <ShieldCheck size={14} color="var(--color-warm-accent)" />
          <span>New Customer Registration</span>
        </div>
        Your account is registered directly to our secure database with encrypted credentials and instant session authentication.
      </div>

      {registerError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.8125rem',
            color: 'var(--color-error)',
            backgroundColor: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
          }}
        >
          <AlertCircle size={16} />
          <span>{registerError}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.8125rem',
            color: 'var(--color-success)',
            backgroundColor: 'var(--color-success-bg)',
            border: '1px solid var(--color-success-border)',
            padding: '0.75rem',
            borderRadius: 'var(--radius-sm)',
            fontWeight: 600,
          }}
        >
          <CheckCircle size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      <FormField
        label="Full Name"
        id="reg-name"
        value={form.fullName}
        onChange={set('fullName')}
        error={errors.fullName}
        placeholder="e.g. Your Full Name"
        autoComplete="name"
        icon={User}
      />

      <FormField
        label="Email Address"
        id="reg-email"
        type="email"
        value={form.email}
        onChange={set('email')}
        error={errors.email}
        placeholder="e.g. name@example.com"
        autoComplete="email"
        icon={Mail}
      />

      <FormField
        label="Mobile Number"
        id="reg-phone"
        type="tel"
        value={form.phone}
        onChange={set('phone')}
        error={errors.phone}
        placeholder="10-digit Indian mobile (optional)"
        autoComplete="tel"
        required={false}
        icon={Phone}
      />

      <FormField
        label="Password"
        id="reg-password"
        type={showPw ? 'text' : 'password'}
        value={form.password}
        onChange={set('password')}
        error={errors.password}
        placeholder="Minimum 6 characters"
        autoComplete="new-password"
        icon={Lock}
        suffix={
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? 'Hide password' : 'Show password'}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-muted)',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
            }}
          >
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
      />

      <FormField
        label="Confirm Password"
        id="reg-confirm"
        type={showConfirm ? 'text' : 'password'}
        value={form.confirmPassword}
        onChange={set('confirmPassword')}
        error={errors.confirmPassword}
        placeholder="Re-type your password"
        autoComplete="new-password"
        icon={Lock}
        suffix={
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-muted)',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
            }}
          >
            {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        }
      />

      <button
        type="submit"
        disabled={isLoading || Boolean(successMsg)}
        style={{
          width: '100%',
          padding: '0.75rem',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: isLoading ? 'var(--color-medium-brown)' : 'var(--color-primary-chocolate)',
          color: '#fff',
          fontWeight: 700,
          fontSize: '0.9375rem',
          border: 'none',
          cursor: isLoading ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          transition: 'background-color 0.2s',
          marginTop: '0.25rem',
        }}
      >
        {isLoading ? (
          <>
            <span
              style={{
                width: '14px',
                height: '14px',
                border: '2px solid rgba(255,255,255,0.4)',
                borderTopColor: '#fff',
                borderRadius: '50%',
                animation: 'spin 0.6s linear infinite',
              }}
            />
            Creating Account...
          </>
        ) : (
          <>
            <UserPlus size={16} /> Create Account
          </>
        )}
      </button>

      <div style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
        Already have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToLogin}
          style={{
            color: 'var(--color-warm-accent)',
            fontWeight: 700,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Sign In
        </button>
      </div>
    </form>
  );
}

/* ─── Modal wrapper ─────────────────────────────────────────────── */
export default function AuthModal({ isOpen, onClose, initialTab = 'login' }) {
  const [tab, setTab] = useState(initialTab);
  const overlayRef = useRef(null);
  const closeRef = useRef(null);

  // Sync tab with initialTab prop when modal opens
  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      // Focus close button on open for accessibility
      setTimeout(() => closeRef.current?.focus(), 50);
    }
  }, [isOpen, initialTab]);

  // Escape key and background scroll lock
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKey);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tab === 'login' ? 'Sign in to KILLEON' : 'Create a KILLEON account'}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 'var(--z-modal)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      {/* Backdrop */}
      <div
        ref={overlayRef}
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: 'rgba(36,23,16,0.65)',
          backdropFilter: 'blur(4px)',
        }}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '460px',
          backgroundColor: 'var(--color-white)',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-xl)',
          animation: 'fadeIn 0.2s ease-out',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-cream-surface)',
          }}
        >
          <div>
            <p
              style={{
                fontSize: '0.6875rem',
                fontWeight: 800,
                letterSpacing: '0.15em',
                color: 'var(--color-warm-accent)',
                textTransform: 'uppercase',
                margin: 0,
              }}
            >
              KILLEON BAGS
            </p>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-primary-chocolate)', margin: 0 }}>
              {tab === 'login' ? 'Sign In to Your Account' : 'Create Customer Account'}
            </h2>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--color-border)',
              backgroundColor: 'var(--color-white)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--color-text-secondary)',
              flexShrink: 0,
              transition: 'all 0.15s',
            }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Tab Switcher */}
        <div
          role="tablist"
          aria-label="Authentication Options"
          style={{ display: 'flex', borderBottom: '1px solid var(--color-border)' }}
        >
          {[
            { key: 'login', label: 'Sign In', Icon: LogIn },
            { key: 'register', label: 'Create Account', Icon: UserPlus },
          ].map(({ key, label, Icon }) => {
            const isCurrent = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                onClick={() => setTab(key)}
                style={{
                  flex: 1,
                  padding: '0.875rem 1rem',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: isCurrent ? 'var(--color-white)' : 'var(--color-cream-bg)',
                  borderBottom: `2px solid ${isCurrent ? 'var(--color-warm-accent)' : 'transparent'}`,
                  color: isCurrent ? 'var(--color-warm-accent)' : 'var(--color-text-secondary)',
                  fontWeight: isCurrent ? 700 : 500,
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.15s',
                }}
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Form */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}>
          {tab === 'login' ? (
            <LoginForm onSuccess={onClose} onSwitchToRegister={() => setTab('register')} />
          ) : (
            <RegisterForm onSuccess={onClose} onSwitchToLogin={() => setTab('login')} />
          )}
        </div>
      </div>
    </div>
  );
}
