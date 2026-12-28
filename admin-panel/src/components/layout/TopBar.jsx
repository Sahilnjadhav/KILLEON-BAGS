import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Bell,
  ChevronDown,
  User,
  Settings,
  LogOut,
  AlertTriangle,
  AlertOctagon,
  XCircle,
  Package,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import { useData } from '../../context/DataContext';
import { NAV_SECTIONS } from '../../data/navConfig';
import { getStockAlertMeta } from '../../utils/helpers';
import ConfirmDialog from '../common/ConfirmDialog';

// Build a flat map of path → label for breadcrumbs
const PATH_LABELS = {};
NAV_SECTIONS.forEach(section => {
  section.items.forEach(item => {
    PATH_LABELS[item.path] = item.label;
  });
});

function getBreadcrumbs(pathname) {
  const crumbs = [{ label: 'Admin', path: null }];
  const found = PATH_LABELS[pathname];
  if (found) crumbs.push({ label: found, path: pathname });
  return crumbs;
}

export default function TopBar() {
  const { toggleMobileSidebar, adminUser, logout } = useAdmin();
  const data = useData();
  const lowStockAlerts = data?.lowStockAlerts || [];
  const lowStockLoading = Boolean(data?.lowStockLoading);
  const refreshLowStockAlerts = data?.refreshLowStockAlerts;

  const location = useLocation();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const profileRef = useRef(null);
  const notificationRef = useRef(null);

  const crumbs = getBreadcrumbs(location.pathname);
  const pageTitle = PATH_LABELS[location.pathname] || 'Admin';

  const adminName = adminUser?.name || 'Administrator';
  const adminEmail = adminUser?.email || '';
  const adminRole = adminUser?.role === 'superadmin' ? 'Superadmin' : 'Administrator';
  const adminInitials = adminName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSignOut = () => {
    setProfileOpen(false);
    setSignOutConfirmOpen(true);
  };

  const confirmSignOut = () => {
    setSignOutConfirmOpen(false);
    logout();
    navigate('/login');
  };

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    function handleClickOutside(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setNotificationsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleToggleNotifications = () => {
    setProfileOpen(false);
    setNotificationsOpen((prev) => {
      const next = !prev;
      if (next && refreshLowStockAlerts) {
        refreshLowStockAlerts();
      }
      return next;
    });
  };

  const handleNotificationClick = (alert) => {
    setNotificationsOpen(false);
    const searchTerm = alert.sku && alert.sku !== 'N/A' ? alert.sku : alert.productName;
    navigate(`/inventory?search=${encodeURIComponent(searchTerm || '')}`);
  };

  return (
    <>
    <header className="admin-topbar" role="banner">
      {/* Left */}
      <div className="topbar-left">
        <button
          className="topbar-menu-btn"
          onClick={toggleMobileSidebar}
          aria-label="Open navigation menu"
          id="mobile-menu-btn"
        >
          <Menu size={20} />
        </button>

        <div className="topbar-page-info">
          <div className="topbar-page-title">{pageTitle}</div>
          <nav className="topbar-breadcrumb" aria-label="Breadcrumb">
            {crumbs.map((crumb, i) => (
              <span key={i} className="flex items-center gap-xs">
                {i > 0 && <span className="breadcrumb-separator">/</span>}
                {crumb.path
                  ? <span className="breadcrumb-current">{crumb.label}</span>
                  : <span>{crumb.label}</span>
                }
              </span>
            ))}
          </nav>
        </div>
      </div>

      {/* Right */}
      <div className="topbar-right">
        {/* Notifications */}
        <div className="topbar-notification-wrapper" ref={notificationRef}>
          <button
            type="button"
            className="topbar-icon-btn"
            onClick={handleToggleNotifications}
            aria-label={
              lowStockAlerts.length > 0
                ? `Notifications (${lowStockAlerts.length} active stock alerts)`
                : 'Notifications (No active stock alerts)'
            }
            aria-expanded={notificationsOpen}
            aria-haspopup="true"
            id="notifications-btn"
          >
            <Bell size={18} />
            {lowStockAlerts.length > 0 && (
              <span
                className="topbar-badge-count"
                aria-label={`${lowStockAlerts.length} stock alerts`}
              >
                {lowStockAlerts.length > 99 ? '99+' : lowStockAlerts.length}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div
              className="notification-dropdown"
              role="region"
              aria-label="Stock alerts notifications"
              id="notifications-dropdown"
            >
              <div className="notification-dropdown-header">
                <div>
                  <div className="notification-dropdown-title">Stock Alerts</div>
                  <div className="notification-dropdown-subtitle">
                    {lowStockAlerts.length === 0
                      ? 'All products have 3+ units in stock'
                      : `${lowStockAlerts.length} item${lowStockAlerts.length === 1 ? '' : 's'} below 3 units`}
                  </div>
                </div>
                <button
                  type="button"
                  className="topbar-icon-btn"
                  onClick={() => refreshLowStockAlerts && refreshLowStockAlerts()}
                  title="Refresh alerts"
                  aria-label="Refresh stock alerts"
                  disabled={lowStockLoading}
                >
                  <RefreshCw size={14} className={lowStockLoading ? 'spin-icon' : ''} />
                </button>
              </div>

              <div className="notification-dropdown-list">
                {lowStockAlerts.length === 0 ? (
                  <div className="notification-empty">
                    <CheckCircle2 size={24} style={{ color: 'var(--color-success)' }} />
                    <span>No low-stock or out-of-stock alerts</span>
                  </div>
                ) : (
                  lowStockAlerts.map((alert) => {
                    const meta = getStockAlertMeta(alert.stock);
                    const AlertIcon =
                      alert.stock === 0
                        ? XCircle
                        : alert.stock === 1
                          ? AlertOctagon
                          : AlertTriangle;

                    return (
                      <button
                        key={alert.alertKey || `${alert.productId}-${alert.variantId || alert.sku}`}
                        type="button"
                        className="notification-item"
                        onClick={() => handleNotificationClick(alert)}
                      >
                        {alert.productImage ? (
                          <img
                            src={alert.productImage}
                            alt={alert.productName}
                            className="notification-item-thumb"
                          />
                        ) : (
                          <div className="notification-item-thumb notification-item-thumb-fallback">
                            <Package size={15} />
                          </div>
                        )}

                        <div className="notification-item-body">
                          <div className="notification-item-title">{alert.productName}</div>
                          <div className="notification-item-meta">
                            <span>{alert.variantName || 'Default'}</span>
                            {alert.sku && alert.sku !== 'N/A' && <span> · {alert.sku}</span>}
                          </div>
                          <div className="notification-item-status-row">
                            <span
                              className="notification-item-pill"
                              style={{ color: meta.color, backgroundColor: meta.bgColor }}
                            >
                              <AlertIcon size={11} />
                              {meta.label}
                            </span>
                            <span className="notification-item-stock" style={{ color: meta.color }}>
                              {alert.stock} left
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="notification-dropdown-footer">
                <button
                  type="button"
                  className="notification-footer-btn"
                  onClick={() => {
                    setNotificationsOpen(false);
                    navigate('/inventory');
                  }}
                >
                  Open Inventory Management
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Profile */}
        <div className="topbar-profile-wrapper" ref={profileRef}>
          <button
            className="topbar-profile-btn"
            onClick={() => setProfileOpen(prev => !prev)}
            aria-expanded={profileOpen}
            aria-haspopup="true"
            id="profile-menu-btn"
          >
            <div className="topbar-avatar" aria-hidden="true">
              {adminInitials}
            </div>
            <div className="topbar-profile-info">
              <span className="topbar-profile-name">{adminName}</span>
              <span className="topbar-profile-role">{adminRole}</span>
            </div>
            <ChevronDown size={14} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
          </button>

          {profileOpen && (
            <div className="profile-dropdown" role="menu" aria-label="Profile menu">
              <div className="profile-dropdown-header">
                <div className="profile-dropdown-name">{adminName}</div>
                <div className="profile-dropdown-email">{adminEmail}</div>
              </div>
              <button className="profile-dropdown-item" role="menuitem" onClick={() => navigate('/settings')}>
                <User size={15} />
                My Profile
              </button>
              <button className="profile-dropdown-item" role="menuitem" onClick={() => navigate('/settings')}>
                <Settings size={15} />
                Settings
              </button>
              <div className="profile-dropdown-divider" />
              <button className="profile-dropdown-item danger" role="menuitem" onClick={handleSignOut}>
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>

      <ConfirmDialog
        isOpen={signOutConfirmOpen}
        title="Confirm Sign Out"
        description="Are you sure you want to sign out of the KILLEON BAGS Admin Panel?"
        confirmLabel="Yes, Sign Out"
        cancelLabel="Cancel"
        onConfirm={confirmSignOut}
        onCancel={() => setSignOutConfirmOpen(false)}
      />
    </>
  );
}
