import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Package,
  Heart,
  ShoppingBag,
  MapPin,
  LogOut,
  Edit2,
  Plus,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
  ChevronRight,
  Mail,
  Phone,
  Lock,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import Breadcrumbs from '../components/common/Breadcrumbs';
import Button from '../components/common/Button';
import AuthModal from '../components/common/AuthModal';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { addressService } from '../services/addressService';
import { orderService } from '../services/orderService';
import { formatINR } from '../utils/currency';
import { isValidEmail, isValidPhone } from '../utils/validation';
import { api, getGuestId as _getGuestId } from '../services/api';
import MyCouponsTab from '../components/account/MyCouponsTab';

const EMPTY_ADDRESS_FORM = {
  fullName: '',
  phone: '',
  pincode: '',
  houseBuilding: '',
  street: '',
  locality: '',
  city: '',
  state: '',
  landmark: '',
  isDefault: false,
};

export default function AccountPage() {
  const { user, isAuthenticated, logout, updateProfile } = useAuth();
  const { addToast } = useApp();
  const { cartCount, cartTotal } = useCart();
  const { wishlistCount } = useWishlist();
  const navigate = useNavigate();

  // State
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'profile' | 'addresses' | 'orders'
  const [authModal, setAuthModal] = useState({ open: false, tab: 'login' });
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '' });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);

  // Address Manager State
  const [addresses, setAddresses] = useState([]);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS_FORM);
  const [addressErrors, setAddressErrors] = useState({});

  // Orders Snapshot
  const [orders, setOrders] = useState([]);

  // Load orders and addresses
  useEffect(() => {
    let isMounted = true;
    if (isAuthenticated) {
      addressService.getAddresses()
        .then((list) => {
          if (isMounted) setAddresses(list || []);
        })
        .catch((err) => {
          console.error('[AccountPage] Error loading addresses:', err);
        });

      orderService.fetchMyOrders()
        .then((list) => {
          if (isMounted) setOrders(list || []);
        })
        .catch((err) => {
          console.error('[AccountPage] Error loading orders:', err);
        });
    } else {
      setAddresses([]);
      setOrders([]);
    }
    return () => { isMounted = false; };
  }, [isAuthenticated]);

  // Sync profile form when user changes or edit mode toggled
  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
      });
    }
  }, [user, isEditingProfile]);

  const handleSignOut = () => {
    setSignOutModalOpen(true);
  };

  const confirmSignOut = () => {
    setSignOutModalOpen(false);
    logout();
    addToast('You have been signed out successfully.', 'info');
    navigate('/');
  };

  /* ─── Profile handlers ─────────────────────────────────────────── */
  const handleProfileSave = (e) => {
    e.preventDefault();
    const errs = {};
    if (!profileForm.name.trim() || profileForm.name.trim().length < 2) {
      errs.name = 'Full name must be at least 2 characters.';
    }
    if (!profileForm.email.trim() || !isValidEmail(profileForm.email)) {
      errs.email = 'Please provide a valid email address.';
    }
    if (profileForm.phone && profileForm.phone.trim()) {
      const clean = profileForm.phone.replace(/\D/g, '');
      if (!isValidPhone(clean)) {
        errs.phone = 'Please enter a valid 10-digit Indian mobile number.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      return;
    }

    setProfileSaving(true);
    setTimeout(() => {
      updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
      });
      setProfileSaving(false);
      setIsEditingProfile(false);
      addToast('Profile information updated successfully!', 'success');
    }, 400);
  };

  /* ─── Address handlers ─────────────────────────────────────────── */
  const handleOpenAddAddress = () => {
    setEditingAddressId(null);
    setAddressForm({
      ...EMPTY_ADDRESS_FORM,
      fullName: user?.name || '',
      phone: user?.phone?.replace(/\D/g, '') || '',
    });
    setAddressErrors({});
    setAddressModalOpen(true);
  };

  const handleOpenEditAddress = (addr) => {
    setEditingAddressId(addr.id);
    setAddressForm({
      fullName: addr.fullName || '',
      phone: addr.phone || '',
      pincode: addr.pincode || '',
      houseBuilding: addr.houseBuilding || '',
      street: addr.street || '',
      locality: addr.locality || '',
      city: addr.city || '',
      state: addr.state || '',
      landmark: addr.landmark || '',
      isDefault: Boolean(addr.isDefault),
    });
    setAddressErrors({});
    setAddressModalOpen(true);
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    const validation = addressService.validateAddress(addressForm);
    if (!validation.isValid) {
      setAddressErrors(validation.errors);
      return;
    }

    const payload = {
      ...addressForm,
      id: editingAddressId || undefined,
    };

    try {
      await addressService.saveAddress(payload);
      const updated = await addressService.getAddresses();
      setAddresses(updated);
      setAddressModalOpen(false);
      addToast(
        editingAddressId ? 'Address updated successfully!' : 'New address saved successfully!',
        'success'
      );
    } catch (err) {
      addToast(err.message || 'Failed to save address', 'error');
    }
  };

  const handleDeleteAddress = async (id) => {
    if (window.confirm('Are you sure you want to remove this delivery address?')) {
      try {
        const updated = await addressService.deleteAddress(id);
        setAddresses(updated);
        addToast('Address removed from your profile.', 'info');
      } catch (err) {
        addToast(err.message || 'Failed to remove address', 'error');
      }
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      const updated = await addressService.setDefaultAddress(id);
      setAddresses(updated);
      addToast('Default delivery address updated.', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to set default address', 'error');
    }
  };

  /* ─── Unauthenticated View ──────────────────────────────────────── */
  if (!isAuthenticated) {
    return (
      <PageContainer>
        <div className="container" style={{ padding: '2rem 1.25rem 4rem', maxWidth: '780px' }}>
          <Breadcrumbs items={[{ label: 'Customer Account' }]} />

          <div
            style={{
              backgroundColor: 'var(--color-white)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-xl)',
              padding: '3rem 2rem',
              boxShadow: 'var(--shadow-sm)',
              marginTop: '1.5rem',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-cream-bg)',
                color: 'var(--color-primary-chocolate)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1.25rem',
              }}
            >
              <User size={36} color="var(--color-warm-accent)" />
            </div>

            <h1 style={{ fontSize: '1.75rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.75rem' }}>
              Customer Account Portal
            </h1>

            <p
              style={{
                fontSize: '0.9375rem',
                color: 'var(--color-text-secondary)',
                maxWidth: '520px',
                margin: '0 auto 2rem',
                lineHeight: 1.6,
              }}
            >
              Sign in to manage your executive bag orders, track pan-India courier shipments, maintain your saved addresses, and access exclusive coupon codes.
            </p>

            {/* Quick Demo Features Pillars */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '1rem',
                textAlign: 'left',
                margin: '0 auto 2.5rem',
                maxWidth: '680px',
              }}
            >
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-surface)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <Package size={20} color="var(--color-warm-accent)" style={{ marginBottom: '6px' }} />
                <h4 style={{ fontSize: '0.875rem', margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                  Order History &amp; AWB Tracking
                </h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                  Real-time milestones for BlueDart &amp; Delhivery dispatches.
                </p>
              </div>

              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-surface)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <MapPin size={20} color="var(--color-warm-accent)" style={{ marginBottom: '6px' }} />
                <h4 style={{ fontSize: '0.875rem', margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                  Saved Delivery Addresses
                </h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                  Manage multiple office &amp; residence addresses for rapid checkout.
                </p>
              </div>

              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-surface)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <Heart size={20} color="var(--color-warm-accent)" style={{ marginBottom: '6px' }} />
                <h4 style={{ fontSize: '0.875rem', margin: '0 0 4px', color: 'var(--color-primary-chocolate)' }}>
                  Personal Wishlist
                </h4>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                  Save your favorite handcrafted briefcases and travel duffels.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <Button
                variant="primary"
                size="lg"
                onClick={() => setAuthModal({ open: true, tab: 'login' })}
                icon={User}
              >
                Sign In to Account
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setAuthModal({ open: true, tab: 'register' })}
              >
                Create New Account
              </Button>
            </div>
          </div>
        </div>

        {/* Auth Modal */}
        <AuthModal
          isOpen={authModal.open}
          onClose={() => setAuthModal((s) => ({ ...s, open: false }))}
          initialTab={authModal.tab}
        />
      </PageContainer>
    );
  }

  /* ─── Authenticated View ────────────────────────────────────────── */
  const userInitials =
    user?.name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2) || 'AS';

  return (
    <PageContainer>
      <div className="container" style={{ padding: '2rem 1.25rem 4rem' }}>
        <Breadcrumbs items={[{ label: 'Customer Account' }]} />

        {/* Dashboard Profile Header */}
        <div
          style={{
            backgroundColor: 'var(--color-white)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-xl)',
            padding: '2rem',
            boxShadow: 'var(--shadow-sm)',
            marginTop: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1.5rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-primary-chocolate)',
                color: 'var(--color-white)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                fontWeight: 800,
                letterSpacing: '0.05em',
                flexShrink: 0,
              }}
            >
              {userInitials}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '1.5rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>
                  {user?.name || 'Customer'}
                </h1>
                <span
                  style={{
                    backgroundColor: 'var(--color-success-bg)',
                    color: 'var(--color-success)',
                    border: '1px solid var(--color-success-border)',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <ShieldCheck size={12} /> Verified Customer
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '4px', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Mail size={14} color="var(--color-text-muted)" /> {user?.email || 'customer@example.com'}
                </span>
                {user.phone && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={14} color="var(--color-text-muted)" /> {user.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <Button variant="secondary" onClick={handleSignOut} icon={LogOut}>
            Sign Out
          </Button>
        </div>

        {/* Shortcut Quick Metric Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
            marginTop: '1.5rem',
          }}
        >
          <Link
            to="/my-orders"
            style={{
              backgroundColor: 'var(--color-white)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              textDecoration: 'none',
              boxShadow: 'var(--shadow-xs)',
              transition: 'transform 0.15s',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-warm-accent)',
                }}
              >
                <Package size={22} />
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Order History
                </p>
                <h4 style={{ fontSize: '1.125rem', margin: 0, color: 'var(--color-primary-chocolate)' }}>
                  {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
                </h4>
              </div>
            </div>
            <ChevronRight size={18} color="var(--color-text-muted)" />
          </Link>

          <Link
            to="/wishlist"
            style={{
              backgroundColor: 'var(--color-white)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              textDecoration: 'none',
              boxShadow: 'var(--shadow-xs)',
              transition: 'transform 0.15s',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-warm-accent)',
                }}
              >
                <Heart size={22} />
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Saved Wishlist
                </p>
                <h4 style={{ fontSize: '1.125rem', margin: 0, color: 'var(--color-primary-chocolate)' }}>
                  {wishlistCount} {wishlistCount === 1 ? 'Bag' : 'Bags'}
                </h4>
              </div>
            </div>
            <ChevronRight size={18} color="var(--color-text-muted)" />
          </Link>

          <Link
            to="/cart"
            style={{
              backgroundColor: 'var(--color-white)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              textDecoration: 'none',
              boxShadow: 'var(--shadow-xs)',
              transition: 'transform 0.15s',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-warm-accent)',
                }}
              >
                <ShoppingBag size={22} />
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Shopping Bag
                </p>
                <h4 style={{ fontSize: '1.125rem', margin: 0, color: 'var(--color-primary-chocolate)' }}>
                  {cartCount} Items ({formatINR(cartTotal)})
                </h4>
              </div>
            </div>
            <ChevronRight size={18} color="var(--color-text-muted)" />
          </Link>

          <button
            type="button"
            onClick={() => setActiveTab('addresses')}
            style={{
              backgroundColor: 'var(--color-white)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              textAlign: 'left',
              boxShadow: 'var(--shadow-xs)',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-cream-bg)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-warm-accent)',
                }}
              >
                <MapPin size={22} />
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Addresses
                </p>
                <h4 style={{ fontSize: '1.125rem', margin: 0, color: 'var(--color-primary-chocolate)' }}>
                  {addresses.length} Saved
                </h4>
              </div>
            </div>
            <ChevronRight size={18} color="var(--color-text-muted)" />
          </button>
        </div>

        {/* Dashboard Tabs */}
        <div
          role="tablist"
          aria-label="Account sections"
          style={{
            display: 'flex',
            gap: '8px',
            borderBottom: '1px solid var(--color-border)',
            marginTop: '2.5rem',
            overflowX: 'auto',
          }}
        >
          {[
            { id: 'overview', label: 'Dashboard Overview' },
            { id: 'profile', label: 'Profile Settings' },
            { id: 'addresses', label: `Saved Addresses (${addresses.length})` },
            { id: 'coupons', label: 'My Coupons' },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isSelected}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '0.875rem 1.25rem',
                  border: 'none',
                  borderBottom: `2px solid ${isSelected ? 'var(--color-warm-accent)' : 'transparent'}`,
                  backgroundColor: 'transparent',
                  color: isSelected ? 'var(--color-warm-accent)' : 'var(--color-text-secondary)',
                  fontWeight: isSelected ? 700 : 500,
                  fontSize: '0.9375rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {/* Recent Orders Section */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>
                  Recent Orders
                </h2>
                <Link
                  to="/my-orders"
                  style={{ fontSize: '0.875rem', color: 'var(--color-warm-accent)', fontWeight: 600, textDecoration: 'underline' }}
                >
                  View All Orders
                </Link>
              </div>

              {orders.length === 0 ? (
                <div
                  style={{
                    backgroundColor: 'var(--color-white)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '3rem 2rem',
                    textAlign: 'center',
                  }}
                >
                  <Package size={40} color="var(--color-text-muted)" style={{ margin: '0 auto 1rem' }} />
                  <h3 style={{ fontSize: '1.125rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem' }}>
                    No Orders Placed Yet
                  </h3>
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                    Your purchase history will appear here once you place an order.
                  </p>
                  <Button to="/shop" variant="primary">
                    Browse Bags Catalog
                  </Button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {orders.slice(0, 2).map((order) => (
                    <div
                      key={order.id}
                      style={{
                        backgroundColor: 'var(--color-white)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1.5rem',
                        boxShadow: 'var(--shadow-xs)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '1.5rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 800, color: 'var(--color-primary-chocolate)', fontSize: '1rem' }}>
                            {order.id}
                          </span>
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 'var(--radius-full)',
                              backgroundColor:
                                order.status === 'Delivered'
                                  ? 'var(--color-success-bg)'
                                  : 'var(--color-warning-bg)',
                              color:
                                order.status === 'Delivered'
                                  ? 'var(--color-success)'
                                  : 'var(--color-warning)',
                            }}
                          >
                            {order.status}
                          </span>
                        </div>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                          Placed on {new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} • {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                        </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>Total Amount</span>
                          <span style={{ fontSize: '1.125rem', fontWeight: 800, color: 'var(--color-primary-chocolate)' }}>
                            {formatINR(order.pricing?.total || 0)}
                          </span>
                        </div>
                        <Button to="/my-orders" variant="secondary" size="sm">
                          Track Shipment
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Default Delivery Address Snippet */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>
                  Primary Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('addresses')}
                  style={{
                    fontSize: '0.875rem',
                    color: 'var(--color-warm-accent)',
                    fontWeight: 600,
                    textDecoration: 'underline',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Manage All ({addresses.length})
                </button>
              </div>

              {addresses.length === 0 ? (
                <div
                  style={{
                    backgroundColor: 'var(--color-white)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-lg)',
                    padding: '2rem',
                    textAlign: 'center',
                  }}
                >
                  <MapPin size={32} color="var(--color-text-muted)" style={{ margin: '0 auto 0.5rem' }} />
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                    No saved addresses yet. Save an address for faster 1-click checkout.
                  </p>
                  <Button variant="primary" size="sm" onClick={handleOpenAddAddress} icon={Plus}>
                    Add New Address
                  </Button>
                </div>
              ) : (
                (() => {
                  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
                  return (
                    <div
                      style={{
                        backgroundColor: 'var(--color-white)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1.5rem',
                        boxShadow: 'var(--shadow-xs)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '1rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
                            {defaultAddr.fullName}
                          </span>
                          <span
                            style={{
                              fontSize: '0.6875rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              backgroundColor: 'var(--color-cream-bg)',
                              color: 'var(--color-warm-accent)',
                              padding: '2px 8px',
                              borderRadius: 'var(--radius-xs)',
                            }}
                          >
                            Default Delivery
                          </span>
                        </div>
                        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0 0 4px', lineHeight: 1.5 }}>
                          {defaultAddr.houseBuilding}, {defaultAddr.street}, {defaultAddr.locality}
                        </p>
                        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: 0 }}>
                          {defaultAddr.city}, {defaultAddr.state} – {defaultAddr.pincode}
                        </p>
                        <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                          Contact: +91 {defaultAddr.phone}
                        </p>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenEditAddress(defaultAddr)}
                        icon={Edit2}
                      >
                        Edit
                      </Button>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PROFILE SETTINGS */}
        {activeTab === 'profile' && (
          <div style={{ marginTop: '2rem', maxWidth: '640px' }}>
            <div
              style={{
                backgroundColor: 'var(--color-white)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
                padding: '2rem',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>
                    Customer Profile Information
                  </h3>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
                    View and update your personal details for orders and invoices.
                  </p>
                </div>

                {!isEditingProfile && (
                  <Button variant="secondary" size="sm" onClick={() => setIsEditingProfile(true)} icon={Edit2}>
                    Edit Profile
                  </Button>
                )}
              </div>

              {isEditingProfile ? (
                <form onSubmit={handleProfileSave} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.875rem',
                        border: `1px solid ${profileErrors.name ? 'var(--color-error)' : 'var(--color-border)'}`,
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.875rem',
                      }}
                      required
                    />
                    {profileErrors.name && (
                      <span role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <AlertCircle size={12} /> {profileErrors.name}
                      </span>
                    )}
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.875rem',
                        border: `1px solid ${profileErrors.email ? 'var(--color-error)' : 'var(--color-border)'}`,
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.875rem',
                      }}
                      required
                    />
                    {profileErrors.email && (
                      <span role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <AlertCircle size={12} /> {profileErrors.email}
                      </span>
                    )}
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.875rem',
                        border: `1px solid ${profileErrors.phone ? 'var(--color-error)' : 'var(--color-border)'}`,
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.875rem',
                      }}
                      placeholder="+91 98765 43210"
                    />
                    {profileErrors.phone && (
                      <span role="alert" style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        <AlertCircle size={12} /> {profileErrors.phone}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                    <Button type="submit" variant="primary" disabled={profileSaving}>
                      {profileSaving ? 'Saving Changes...' : 'Save Profile'}
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => setIsEditingProfile(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.5rem', fontSize: '0.9375rem' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>Full Name:</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-primary-chocolate)' }}>{user.name}</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.5rem', fontSize: '0.9375rem' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>Email Address:</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-primary-chocolate)' }}>{user.email}</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.5rem', fontSize: '0.9375rem' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>Mobile Number:</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-primary-chocolate)' }}>
                      {user.phone || 'Not provided'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '0.5rem', fontSize: '0.9375rem' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>Account Type:</span>
                    <span style={{ fontWeight: 600, color: 'var(--color-warm-accent)', textTransform: 'capitalize' }}>
                      {user.role || 'Customer'}
                    </span>
                  </div>

                  <div
                    style={{
                      marginTop: '1rem',
                      padding: '0.875rem',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--color-cream-surface)',
                      border: '1px solid var(--color-border)',
                      fontSize: '0.8125rem',
                      color: 'var(--color-text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <Lock size={15} color="var(--color-warm-accent)" />
                    <span>Secure session active. Profile details are synchronized with your KILLEON customer account.</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SAVED ADDRESSES */}
        {activeTab === 'addresses' && (
          <div style={{ marginTop: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.25rem', color: 'var(--color-primary-chocolate)', margin: 0 }}>
                  Saved Delivery Addresses
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
                  Manage addresses for express dispatch across Bangalore, Mumbai, Delhi, and all India pincodes.
                </p>
              </div>

              <Button variant="primary" size="sm" onClick={handleOpenAddAddress} icon={Plus}>
                Add New Address
              </Button>
            </div>

            {addresses.length === 0 ? (
              <div
                style={{
                  backgroundColor: 'var(--color-white)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-xl)',
                  padding: '3rem 2rem',
                  textAlign: 'center',
                }}
              >
                <MapPin size={48} color="var(--color-text-muted)" style={{ margin: '0 auto 1rem' }} />
                <h4 style={{ fontSize: '1.125rem', color: 'var(--color-primary-chocolate)', marginBottom: '0.5rem' }}>
                  No Addresses Saved
                </h4>
                <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', marginBottom: '1.5rem', maxWidth: '400px', margin: '0 auto 1.5rem' }}>
                  Add your home or office address to enable instant 1-click checkout for your executive bags.
                </p>
                <Button variant="primary" onClick={handleOpenAddAddress} icon={Plus}>
                  Add Address Now
                </Button>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: '1.5rem',
                }}
              >
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    style={{
                      backgroundColor: 'var(--color-white)',
                      border: `1px solid ${addr.isDefault ? 'var(--color-warm-accent)' : 'var(--color-border)'}`,
                      borderRadius: 'var(--radius-lg)',
                      padding: '1.5rem',
                      boxShadow: 'var(--shadow-xs)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      position: 'relative',
                    }}
                  >
                    <div>
                      {/* Top Header */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-primary-chocolate)' }}>
                          {addr.fullName}
                        </span>
                        {addr.isDefault && (
                          <span
                            style={{
                              fontSize: '0.6875rem',
                              fontWeight: 800,
                              textTransform: 'uppercase',
                              backgroundColor: 'var(--color-cream-bg)',
                              color: 'var(--color-warm-accent)',
                              padding: '2px 8px',
                              borderRadius: 'var(--radius-xs)',
                              border: '1px solid var(--color-border)',
                            }}
                          >
                            Default
                          </span>
                        )}
                      </div>

                      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: '0 0 4px' }}>
                        {addr.houseBuilding}, {addr.street}
                      </p>
                      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, margin: '0 0 4px' }}>
                        {addr.locality}, {addr.city}, {addr.state} – {addr.pincode}
                      </p>
                      {addr.landmark && (
                        <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', margin: '0 0 6px' }}>
                          Landmark: {addr.landmark}
                        </p>
                      )}
                      <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-primary)', fontWeight: 600, marginTop: '8px' }}>
                        Phone: +91 {addr.phone}
                      </p>
                    </div>

                    {/* Actions */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderTop: '1px solid var(--color-border)',
                        paddingTop: '1rem',
                        marginTop: '1.25rem',
                      }}
                    >
                      <div>
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAddress(addr.id)}
                            style={{
                              fontSize: '0.75rem',
                              color: 'var(--color-warm-accent)',
                              fontWeight: 700,
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          >
                            Set as Default
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditAddress(addr)}
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--color-text-primary)',
                            fontWeight: 600,
                            background: 'none',
                            border: '1px solid var(--color-border)',
                            borderRadius: 'var(--radius-xs)',
                            padding: '4px 10px',
                            cursor: 'pointer',
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--color-error)',
                            fontWeight: 600,
                            background: 'none',
                            border: '1px solid var(--color-error-border)',
                            borderRadius: 'var(--radius-xs)',
                            padding: '4px 10px',
                            cursor: 'pointer',
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add/Edit Address Modal */}
        <Modal
          isOpen={addressModalOpen}
          onClose={() => setAddressModalOpen(false)}
          title={editingAddressId ? 'Edit Delivery Address' : 'Add New Delivery Address'}
          maxWidth="560px"
        >
          <form onSubmit={handleSaveAddress} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  value={addressForm.fullName}
                  onChange={(e) => setAddressForm({ ...addressForm, fullName: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.fullName ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="e.g. Your Full Name"
                  required
                />
                {addressErrors.fullName && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.fullName}
                  </span>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  value={addressForm.phone}
                  onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.phone ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="10-digit Indian mobile"
                  required
                />
                {addressErrors.phone && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.phone}
                  </span>
                )}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                Flat / House / Building *
              </label>
              <input
                type="text"
                value={addressForm.houseBuilding}
                onChange={(e) => setAddressForm({ ...addressForm, houseBuilding: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.625rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${addressErrors.houseBuilding ? 'var(--color-error)' : 'var(--color-border)'}`,
                  fontSize: '0.875rem',
                }}
                placeholder="e.g. Flat 402, Royal Palms Apartments"
                required
              />
              {addressErrors.houseBuilding && (
                <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                  {addressErrors.houseBuilding}
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  Street / Road *
                </label>
                <input
                  type="text"
                  value={addressForm.street}
                  onChange={(e) => setAddressForm({ ...addressForm, street: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.street ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="e.g. MG Road, Off Brigade Junction"
                  required
                />
                {addressErrors.street && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.street}
                  </span>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  Area / Locality *
                </label>
                <input
                  type="text"
                  value={addressForm.locality}
                  onChange={(e) => setAddressForm({ ...addressForm, locality: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.locality ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="e.g. Ashok Nagar"
                  required
                />
                {addressErrors.locality && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.locality}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  City *
                </label>
                <input
                  type="text"
                  value={addressForm.city}
                  onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.city ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="e.g. Bengaluru"
                  required
                />
                {addressErrors.city && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.city}
                  </span>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  State *
                </label>
                <input
                  type="text"
                  value={addressForm.state}
                  onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.state ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="e.g. Karnataka"
                  required
                />
                {addressErrors.state && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.state}
                  </span>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                  PIN Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={addressForm.pincode}
                  onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.625rem 0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${addressErrors.pincode ? 'var(--color-error)' : 'var(--color-border)'}`,
                    fontSize: '0.875rem',
                  }}
                  placeholder="560001"
                  required
                />
                {addressErrors.pincode && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-error)', display: 'block', marginTop: '2px' }}>
                    {addressErrors.pincode}
                  </span>
                )}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, marginBottom: '4px' }}>
                Landmark (Optional)
              </label>
              <input
                type="text"
                value={addressForm.landmark}
                onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.625rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  fontSize: '0.875rem',
                }}
                placeholder="e.g. Opposite Metro Station Pillar 124"
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '0.25rem' }}>
              <input
                type="checkbox"
                id="addr-default"
                checked={addressForm.isDefault}
                onChange={(e) => setAddressForm({ ...addressForm, isDefault: e.target.checked })}
                style={{ cursor: 'pointer' }}
              />
              <label htmlFor="addr-default" style={{ fontSize: '0.8125rem', color: 'var(--color-text-primary)', cursor: 'pointer' }}>
                Set as my default shipping address
              </label>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <Button type="submit" variant="primary" fullWidth>
                {editingAddressId ? 'Update Address' : 'Save Address'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setAddressModalOpen(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Modal>

        {/* Auth Modal for re-auth if needed */}
        <AuthModal
          isOpen={authModal.open}
          onClose={() => setAuthModal((s) => ({ ...s, open: false }))}
          initialTab={authModal.tab}
        />

        {/* TAB 4: MY COUPONS */}
        {activeTab === 'coupons' && (
          <MyCouponsTab guestId={_getGuestId()} />
        )}

        {/* Sign Out Confirmation Modal */}
        <Modal
          isOpen={signOutModalOpen}
          onClose={() => setSignOutModalOpen(false)}
          title="Sign Out?"
          maxWidth="420px"
        >
          <div style={{ textAlign: 'center', padding: '0.5rem 0 1rem' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-cream-bg)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.25rem',
              }}
            >
              <LogOut size={26} color="var(--color-warm-accent)" />
            </div>
            <p
              style={{
                fontSize: '0.9375rem',
                color: 'var(--color-text-secondary)',
                lineHeight: 1.6,
                margin: '0 auto 1.75rem',
                maxWidth: '340px',
              }}
            >
              Are you sure you want to sign out of your KILLEON BAGS account?
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
              <Button
                variant="secondary"
                onClick={() => setSignOutModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={confirmSignOut}
                icon={LogOut}
              >
                Yes, Sign Out
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </PageContainer>
  );
}
