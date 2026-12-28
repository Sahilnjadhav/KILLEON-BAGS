import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShoppingBag, Heart, User, Menu, X, ArrowRight } from 'lucide-react';
import AnnouncementBar from './AnnouncementBar';
import DesktopNavigation from './DesktopNavigation';
import MobileNavigation from './MobileNavigation';
import IconButton from '../common/IconButton';
import AuthModal from '../common/AuthModal';
import { useApp } from '../../context/AppContext';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAuth } from '../../context/AuthContext';

export default function Header() {
  const {
    brand,
    toggleMobileMenu,
    isMobileMenuOpen,
    isMobileSearchOpen,
    toggleMobileSearch,
  } = useApp();
  const { cartCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { isAuthenticated, user, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [authModal, setAuthModal] = useState({ open: false, tab: 'login' });
  const navigate = useNavigate();

  const openLogin = () => setAuthModal({ open: true, tab: 'login' });
  const openRegister = () => setAuthModal({ open: true, tab: 'register' });
  const closeAuth = () => setAuthModal((s) => ({ ...s, open: false }));

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/search');
    }
  };

  return (
    <>
      <AnnouncementBar />

      <header className="site-header" id="main-header">
        <div className="header-container">
          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            className="action-icon-btn mobile-menu-toggle"
            onClick={toggleMobileMenu}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          {/* Brand Logo */}
          <Link to="/" className="brand-logo-link" aria-label={`${brand.name} ${brand.descriptor || 'BAGS'} Home`}>
            <span className="brand-logo-text">{brand.name}</span>
            <span className="brand-logo-descriptor">{brand.descriptor || 'BAGS'}</span>
          </Link>

          {/* Desktop Navigation Links */}
          <DesktopNavigation />

          {/* Desktop Search Bar */}
          <form className="header-search" onSubmit={handleSearchSubmit} role="search">
            <div className="search-input-wrapper">
              <Search size={16} className="search-icon-left" aria-hidden="true" />
              <input
                type="search"
                className="search-input"
                placeholder="Search backpacks, briefcases, luggage..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search bag catalog"
              />
              <button
                type="submit"
                className="search-submit-btn"
                aria-label="Submit search"
              >
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Action Icons */}
          <div className="header-actions">
            {/* Mobile Search Toggle */}
            <button
              type="button"
              className="action-icon-btn mobile-search-toggle"
              onClick={toggleMobileSearch}
              aria-label="Toggle mobile search input"
            >
              <Search size={20} />
            </button>

            {/* Account Link / Auth trigger */}
            {isAuthenticated ? (
              <Link
                to="/profile"
                aria-label={`My account: ${user?.name || 'Customer'}`}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-warm-accent)', fontWeight: 700, fontSize: '0.8125rem', textDecoration: 'none' }}
              >
                <div style={{ width: '30px', height: '30px', borderRadius: '50%', backgroundColor: 'var(--color-warm-accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800, flexShrink: 0 }}>
                  {user?.name?.charAt(0)?.toUpperCase() || 'C'}
                </div>
              </Link>
            ) : (
              <button
                type="button"
                onClick={openLogin}
                aria-label="Sign in to your account"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px' }}
              >
                <User size={22} />
              </button>
            )}

            {/* Wishlist Link with Live Count */}
            <IconButton
              icon={Heart}
              to="/wishlist"
              badgeCount={wishlistCount}
              ariaLabel={`Wishlist with ${wishlistCount} items`}
            />

            {/* Shopping Cart Link with Live Count */}
            <IconButton
              icon={ShoppingBag}
              to="/cart"
              badgeCount={cartCount}
              ariaLabel={`Shopping Cart with ${cartCount} items`}
            />
          </div>
        </div>

        {/* Mobile Collapsible Search Bar */}
        {isMobileSearchOpen && (
          <div className="mobile-search-bar">
            <form onSubmit={handleSearchSubmit} role="search">
              <div className="search-input-wrapper">
                <Search size={16} className="search-icon-left" aria-hidden="true" />
                <input
                  type="search"
                  className="search-input"
                  placeholder="Search bags, clutches, duffels..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                  aria-label="Search bag catalog"
                />
                <button
                  type="submit"
                  className="search-submit-btn"
                  aria-label="Submit search"
                >
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Drawer */}
      <MobileNavigation onOpenLogin={openLogin} onOpenRegister={openRegister} />

      {/* Auth Modal */}
      <AuthModal isOpen={authModal.open} onClose={closeAuth} initialTab={authModal.tab} />
    </>
  );
}
