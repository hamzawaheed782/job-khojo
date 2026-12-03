import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const refreshAuth = useCallback(async () => {
    try {
      const data = await api('/auth/me');
      setUser({ ...data.user, hasResume: data.hasResume, matchStatus: data.matchStatus });
      setAuthError('');
      return data;
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setAuthError('');
        return null;
      }
      setAuthError(error.message);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth().catch(() => setLoading(false));
  }, [refreshAuth]);

  const value = useMemo(() => ({
    user,
    loading,
    authError,
    refreshAuth,
    setUser,
  }), [user, loading, authError, refreshAuth]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
