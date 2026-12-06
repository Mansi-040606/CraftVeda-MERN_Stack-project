import { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

// WHERE USED: ProtectedRoute, Header, CartContext, ReviewsSection, dashboards
// and any page that needs the current user or auth actions.
// HOW USED: reads the AuthProvider context and throws if mounted outside it.
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// WHERE USED: main.jsx — wraps App so every page sees the logged-in session.
// HOW USED: keeps user/token in state, restores the session from localStorage,
// and exposes login/register/logout/updateUser through context value.
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  // HOW USED: on mount or token change — load the profile when a token exists,
  // otherwise finish loading so routes can render.
  useEffect(() => {
    if (token) {
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, [token]);

  // HOW USED: fills user state after login/refresh; logs out on a dead token.
  const fetchProfile = async () => {
    try {
      // QUERY: main — fetch the current user's profile for the stored token.
      const response = await authService.getProfile();
      if (response.data.success) {
        setUser(response.data.user);
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  // WHERE USED: Auth page password sign-in form.
  // HOW USED: stores the returned token in localStorage + state and returns
  // the user so the page can redirect by role.
  const login = async (email, password) => {
    // QUERY: main — exchange email/password for a session token and user.
    const response = await authService.login({ email, password });
    if (response.data.success) {
      const { token: newToken, user: userData } = response.data;
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return userData;
    }
  };

  // WHERE USED: Auth page "Continue with Google" button.
  // HOW USED: same contract as login() — stores the token and returns the
  // user so the Auth page redirects exactly like a password sign-in.
  const loginWithGoogle = async (credential) => {
    // QUERY: main — exchange the Google credential for a session token and user.
    const response = await authService.loginWithGoogle(credential);
    if (response.data.success) {
      const { token: newToken, user: userData } = response.data;
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return userData;
    }
  };

  // WHERE USED: Auth page registration form.
  // HOW USED: creates the account, logs the user in, returns the user.
  const register = async (name, email, password) => {
    // QUERY: main — create a new account and receive a session token.
    const response = await authService.register({ name, email, password });
    if (response.data.success) {
      const { token: newToken, user: userData } = response.data;
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      return userData;
    }
  };

  // HOW USED: clears token + user so ProtectedRoute redirects to /auth.
  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  // HOW USED: merges fields into the current user (e.g. after an avatar or
  // profile upload) without refetching the whole profile.
  const updateUser = (patch) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
  };

  // HOW USED: context payload — session data plus auth actions.
  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    role: user?.role || null,
    login,
    loginWithGoogle,
    register,
    logout,
    updateUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
