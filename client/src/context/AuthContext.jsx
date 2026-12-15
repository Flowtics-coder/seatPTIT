// client/src/context/AuthContext.jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/seatptit.api.js';

const TOKEN_KEY = 'seatptit_token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [penalty, setPenalty] = useState(null);
  const [activeBooking, setActiveBooking] = useState(null);
  const [loading, setLoading] = useState(true);

  const applyPayload = useCallback((data) => {
    if (!data) return;
    if (data.user !== undefined) setUser(data.user);
    if (data.penalty !== undefined) setPenalty(data.penalty);
    if (data.activeBooking !== undefined) setActiveBooking(data.activeBooking);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setPenalty(null);
    setActiveBooking(null);
  }, []);

  const refreshAuth = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return null;
    }
    try {
      const res = await authApi.me();
      applyPayload(res.data);
      return res.data;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [applyPayload, logout]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    const handleUnauth = () => logout();
    window.addEventListener('seatptit:unauthorized', handleUnauth);
    return () => window.removeEventListener('seatptit:unauthorized', handleUnauth);
  }, [logout]);

  const login = useCallback(
    async (identifier, password) => {
      const res = await authApi.login({ identifier, password });
      localStorage.setItem(TOKEN_KEY, res.data.token);
      applyPayload(res.data);
      return res.data;
    },
    [applyPayload]
  );

  const register = useCallback(
    async (form) => {
      const res = await authApi.register(form);
      localStorage.setItem(TOKEN_KEY, res.data.token);
      applyPayload(res.data);
      return res.data;
    },
    [applyPayload]
  );

  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'receptionist' || isAdmin;

  const value = useMemo(
    () => ({
      user,
      penalty,
      activeBooking,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin,
      isStaff,
      setPenalty,
      setActiveBooking,
      refreshAuth,
      login,
      register,
      logout,
    }),
    [user, penalty, activeBooking, loading, isAdmin, isStaff, refreshAuth, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong <AuthProvider>');
  return ctx;
}
