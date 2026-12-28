import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { storageService } from '../services/storageService';
import api, { getToken, setToken, removeToken } from '../services/api';
import { orderService } from '../services/orderService';

const AuthContext = createContext(null);
const AUTH_STORAGE_KEY = 'auth_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    return storageService.get(AUTH_STORAGE_KEY, null);
  });
  const [loading, setLoading] = useState(true);

  // Sync state to local cache
  useEffect(() => {
    if (user) {
      storageService.set(AUTH_STORAGE_KEY, user);
    } else {
      storageService.remove(AUTH_STORAGE_KEY);
    }
  }, [user]);

  // On mount, verify existing JWT token with backend
  useEffect(() => {
    const verifySession = async () => {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const data = await api.auth.getMe();
        if (data && data.user) {
          setUser(data.user);
        }
      } catch (err) {
        console.warn('[AuthContext] Session verification failed, clearing expired session.', err.message);
        removeToken();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, []);

  const login = useCallback(async (credentials) => {
    if (!credentials?.email || !credentials?.password) {
      throw new Error('Please provide both email address and password.');
    }

    try {
      const res = await api.auth.login({
        email: credentials.email.trim(),
        password: credentials.password,
      });

      if (res && res.token && res.user) {
        setToken(res.token);
        setUser(res.user);
        return res.user;
      }
      throw new Error(res?.message || 'Login failed. Please check your credentials.');
    } catch (err) {
      throw err;
    }
  }, []);

  const register = useCallback(async (userData) => {
    try {
      const res = await api.auth.register({
        name: userData.name || userData.fullName,
        email: userData.email,
        password: userData.password,
        phone: userData.phone,
      });

      if (res && res.token && res.user) {
        setToken(res.token);
        setUser(res.user);
        return res.user;
      }
      throw new Error(res.message || 'Registration failed');
    } catch (err) {
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    removeToken();
    orderService.clearCache();
    storageService.remove('user_addresses');
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updates) => {
    try {
      const token = getToken();
      if (token) {
        const res = await api.auth.updateProfile(updates);
        if (res && res.user) {
          setUser(res.user);
          return res.user;
        }
      }
      // Offline fallback
      setUser((prev) => (prev ? { ...prev, ...updates } : null));
    } catch (err) {
      console.error('[AuthContext] Failed to update profile on backend:', err.message);
      throw err;
    }
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    loading,
    login,
    register,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
