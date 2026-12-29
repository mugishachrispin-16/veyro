import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import api from '../services/api';
import { useI18n } from '../i18n/I18nContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setLanguage } = useI18n();

  // Restore the language saved on the user's profile after login / refresh.
  // Falls back to the locally stored choice when the account has none yet.
  const applyUserLanguage = useCallback((profile) => {
    if (!profile?.language) return;

    // The account preference wins, except when the user explicitly picked
    // French on the login screen while the account still has the default
    // English: keep their choice and save it to the profile.
    const stored = localStorage.getItem('mizero_language');
    if (profile.language === 'en' && stored === 'fr') {
      setLanguage('fr');
      return;
    }
    setLanguage(profile.language, { persist: false });
  }, [setLanguage]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
      fetchUser();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUser = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      localStorage.setItem('user', JSON.stringify(data.user));
      applyUserLanguage(data.user);
    } catch {
      setUser(null);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } finally {
      setLoading(false);
    }
  }, [applyUserLanguage]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
    applyUserLanguage(data.user);
    return data;
  }, [applyUserLanguage]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  }, []);

  const getUserDepartments = useCallback(() => {
    if (!user) return [];
    return user.department_ids || (user.department_id ? [user.department_id] : []);
  }, [user]);

  const hasRole = useCallback((...roles) => {
    if (!user) return false;
    // /auth/login returns `role`; /auth/me returns `role_name`. Accept both so
    // role checks keep working after a page refresh refreshes the user object.
    const roleName = user.role || user.role_name;
    return roles.includes(roleName);
  }, [user]);

  const value = useMemo(() => ({
    user, loading, login, logout, hasRole, getUserDepartments
  }), [user, loading, login, logout, hasRole, getUserDepartments]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
