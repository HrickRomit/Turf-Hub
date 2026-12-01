import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authApi from '../api/authApi';
import { getStoredToken, setStoredToken } from '../api/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const hydrate = useCallback(async () => {
    try {
      if (getStoredToken()) {
        const res = await authApi.getMe();
        setUser(res.data?.user || null);
      } else {
        // Attempt silent restore via httpOnly refresh cookie if present
        const res = await authApi.refreshToken();
        if (res.data?.accessToken) {
          setStoredToken(res.data.accessToken);
          setUser(res.data.user || null);
        }
      }
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const register = async (payload) => {
    const res = await authApi.register(payload);
    setStoredToken(res.data?.accessToken);
    setUser(res.data?.user || null);
    return res.data?.user;
  };

  const login = async (payload) => {
    const res = await authApi.login(payload);
    setStoredToken(res.data?.accessToken);
    setUser(res.data?.user || null);
    return res.data?.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session even if server cookie already expired
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
