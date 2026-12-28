import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import adminApi, { getAdminToken, setAdminAuth, getAdminUser, clearAdminAuth } from '../services/api';

// =============================================================================
// ADMIN CONTEXT — Authentication, sidebar state, toast notifications
// =============================================================================

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
  // Auth state
  const [adminToken, setAdminToken] = useState(() => getAdminToken());
  const [adminUser, setAdminUser] = useState(() => getAdminUser());
  const [authLoading, setAuthLoading] = useState(true);

  // Layout & UI state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Verify admin session on mount
  useEffect(() => {
    let isMounted = true;
    const verifySession = async () => {
      const token = getAdminToken();
      if (!token) {
        if (isMounted) setAuthLoading(false);
        return;
      }

      try {
        const res = await adminApi.auth.getMe();
        if (isMounted && res && res.user) {
          // Ensure role is admin or superadmin
          if (res.user.role === 'admin' || res.user.role === 'superadmin') {
            setAdminUser(res.user);
            setAdminToken(token);
            setAdminAuth(token, res.user);
          } else {
            console.warn('[AdminContext] User lacks admin privileges. Clearing session.');
            clearAdminAuth();
            setAdminUser(null);
            setAdminToken(null);
          }
        }
      } catch (err) {
        console.warn('[AdminContext] Session verification failed, clearing expired admin session:', err.message);
        clearAdminAuth();
        if (isMounted) {
          setAdminUser(null);
          setAdminToken(null);
        }
      } finally {
        if (isMounted) setAuthLoading(false);
      }
    };

    verifySession();
    return () => {
      isMounted = false;
    };
  }, []);

  // Admin login handler
  const login = useCallback(async (credentials) => {
    try {
      const res = await adminApi.auth.login({
        email: credentials.email.trim(),
        password: credentials.password,
      });

      if (res && res.token && res.user) {
        if (res.user.role !== 'admin' && res.user.role !== 'superadmin') {
          throw new Error('Access denied: You do not have administrator permissions.');
        }

        setAdminAuth(res.token, res.user);
        setAdminToken(res.token);
        setAdminUser(res.user);
        return res.user;
      }
      throw new Error(res.message || 'Login failed.');
    } catch (err) {
      throw err;
    }
  }, []);

  // Admin logout handler
  const logout = useCallback(() => {
    clearAdminAuth();
    setAdminToken(null);
    setAdminUser(null);
  }, []);

  // Sidebar helpers
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const toggleMobileSidebar = useCallback(() => {
    setMobileSidebarOpen((prev) => !prev);
  }, []);

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  // Toast helpers
  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const value = {
    // Auth
    adminToken,
    adminUser,
    isAuthenticated: Boolean(adminToken && adminUser),
    authLoading,
    login,
    logout,

    // Layout
    sidebarCollapsed,
    mobileSidebarOpen,
    toasts,
    toggleSidebar,
    toggleMobileSidebar,
    closeMobileSidebar,
    addToast,
    removeToast,
  };

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
