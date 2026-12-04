import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

// Holds "who is logged in" for the whole app.
// The JWT lives in localStorage so a page refresh keeps you logged in; on
// start-up we call /auth/me to turn that token back into a user object.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return;
    api
      .get('/auth/me')
      .then(({ user }) => setUser(user))
      .catch(() => tokenStore.clear()) // invalid/expired token
      .finally(() => setLoading(false));
  }, []);

  const logout = useCallback(() => {
    // JWTs are stateless: "logging out" simply means forgetting the token.
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, [logout]);

  const handleAuth = useCallback(({ token, user }) => {
    tokenStore.set(token);
    setUser(user);
    return user;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAdmin: user?.role === 'ADMIN',
      login: (email, password) => api.post('/auth/login', { email, password }).then(handleAuth),
      register: (name, email, password) => api.post('/auth/register', { name, email, password }).then(handleAuth),
      logout,
      setUser,
    }),
    [user, loading, logout, handleAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
