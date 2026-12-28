import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { X, ChevronRight, ShoppingBag, Heart, User, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

const MOBILE_NAV_ITEMS = [
  { label: 'Home', path: '/' },
  { label: 'Shop All Bags', path: '/shop' },
  { label: 'Office Bags', path: '/categories/office-bags' },
  { label: 'Laptop Bags', path: '/categories/laptop-bags' },
  { label: 'Business Briefcases', path: '/categories/business-briefcases' },
  { label: 'Backpacks', path: '/categories/backpacks' },
  { label: 'College Bags', path: '/categories/college-bags' },
  { label: 'School Bags', path: '/categories/school-bags' },
  { label: 'Travel Bags', path: '/categories/travel-bags' },
  { label: 'Duffel Bags', path: '/categories/duffel-bags' },
  { label: 'Sling Bags', path: '/categories/sling-bags' },
  { label: 'Special Offers', path: '/offers' },
  { label: 'About Us', path: '/about' },
  { label: 'Contact Us', path: '/contact' },
  { label: 'FAQs & Support', path: '/faq' },
];

export default function MobileNavigation({ onOpenLogin, onOpenRegister }) {
  const { isMobileMenuOpen, closeMobileMenu, brand } = useApp();
  const { isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`mobile-drawer-overlay ${isMobileMenuOpen ? 'is-open' : ''}`}
        onClick={closeMobileMenu}
        aria-hidden="true"
      />

      {/* Drawer */}
      <div
        className={`mobile-drawer ${isMobileMenuOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile Navigation"
      >
        <div className="mobile-drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="brand-logo-text" style={{ fontSize: '1.25rem' }}>
              {brand.name}
            </span>
            <span className="brand-logo-descriptor" style={{ fontSize: '0.625rem' }}>
              {brand.descriptor || 'BAGS'}
            </span>
          </div>

          <button
            type="button"
            onClick={closeMobileMenu}
            aria-label="Close navigation menu"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-full)',
              color: 'var(--color-primary-chocolate)',
            }}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="mobile-nav-list" aria-label="Mobile Menu">
          {MOBILE_NAV_ITEMS.map((item) => (
            <div key={item.path} className="mobile-nav-item">
              <NavLink
                to={item.path}
                end={item.path === '/'}
                onClick={closeMobileMenu}
                className={({ isActive }) =>
                  `mobile-nav-link ${isActive ? 'active' : ''}`
                }
              >
                <span>{item.label}</span>
                <ChevronRight size={16} color="var(--color-text-muted)" aria-hidden="true" />
              </NavLink>
            </div>
          ))}
        </nav>

        <div className="mobile-drawer-footer">
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
              fontSize: '0.875rem',
            }}
          >
            {isAuthenticated ? (
              <NavLink
                to="/profile"
                onClick={closeMobileMenu}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: 'var(--color-primary-chocolate)',
                  fontWeight: 600,
                }}
              >
                <User size={16} color="var(--color-warm-accent)" />
                <span>My Profile ({user?.name?.split(' ')[0] || 'Customer'})</span>
              </NavLink>
            ) : (
              <div style={{ display: 'flex', gap: '8px', marginBottom: '0.25rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    onOpenLogin?.();
                  }}
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-primary-chocolate)',
                    color: '#fff',
                    fontWeight: 600,
                    fontSize: '0.8125rem',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMobileMenu();
                    onOpenRegister?.();
                  }}
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--color-cream-bg)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-primary-chocolate)',
                    fontWeight: 600,
                    fontSize: '0.8125rem',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  Register
                </button>
              </div>
            )}
            <NavLink
              to="/wishlist"
              onClick={closeMobileMenu}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--color-text-secondary)',
              }}
            >
              <Heart size={16} />
              <span>Wishlist</span>
            </NavLink>
            <NavLink
              to="/cart"
              onClick={closeMobileMenu}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--color-text-secondary)',
              }}
            >
              <ShoppingBag size={16} />
              <span>Shopping Cart</span>
            </NavLink>
            <div
              style={{
                marginTop: '0.5rem',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--color-border)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.75rem',
                color: 'var(--color-text-muted)',
              }}
            >
              <ShieldCheck size={14} color="var(--color-success)" />
              <span>100% Genuine Handcrafted Bags</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
