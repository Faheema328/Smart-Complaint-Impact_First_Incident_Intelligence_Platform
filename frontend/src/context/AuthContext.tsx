import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { UserRole, ViewMode, User } from '../types';

export const isTokenExpired = (rawToken: string | null): boolean => {
  if (!rawToken) return true;
  try {
    const parts = rawToken.split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1]));
    if (typeof payload.exp !== 'number') return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
};

interface AuthContextType {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  currentRole: UserRole | null;
  currentView: ViewMode;
  login: (token: string, user: User) => void;
  logout: () => void;
  setCurrentView: (view: ViewMode | string) => void;
  switchRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const getMainRole = (u: any): UserRole | null => {
  if (!u) return null;
  if (typeof u.role === 'string' && u.role) return u.role as UserRole;
  if (Array.isArray(u.roles) && u.roles.length > 0) return u.roles[0] as UserRole;
  return 'ROLE_USER';
};

export const getDefaultHomeView = (role: UserRole | null): ViewMode => {
  if (role === 'ROLE_ADMIN') return 'admin-queue';
  if (role === 'ROLE_OPERATOR') return 'operator-incidents';
  if (role === 'ROLE_USER') return 'citizen-report';
  return 'landing';
};

export const resolveAuthorizedView = (
  rawTarget: string | undefined | null,
  role: UserRole | null
): ViewMode => {
  const clean = (rawTarget || '').replace(/^#\/?/, '').trim().toLowerCase();

  // Health check / System Status: restricted to authenticated Admin and Operator roles only
  if (clean === 'health' || clean === 'status' || clean === 'system-status') {
    if (role === 'ROLE_ADMIN' || role === 'ROLE_OPERATOR') {
      return 'health';
    }
    return getDefaultHomeView(role);
  }

  // Explicit or implicit Home requests
  if (!clean || clean === 'landing' || clean === 'home') {
    return getDefaultHomeView(role);
  }

  // Public visitor: unauthorized routes always fall back to public landing page
  if (!role) {
    return 'landing';
  }

  // Admin access: operations command, staff management, analytics, citizen portal, health
  if (role === 'ROLE_ADMIN') {
    if (clean === 'admin-staff' || clean === 'staff') return 'admin-staff';
    if (clean === 'admin-analytics' || clean === 'analytics') return 'admin-analytics';
    if (clean === 'citizen-report' || clean === 'citizen' || clean === 'report') return 'citizen-report';
    if (clean === 'admin-queue' || clean === 'queue' || clean === 'operations') return 'admin-queue';
    return 'admin-queue';
  }

  // Operator access: workspace and operational analytics
  if (role === 'ROLE_OPERATOR') {
    if (clean === 'admin-analytics' || clean === 'analytics') return 'admin-analytics';
    if (clean === 'operator-incidents' || clean === 'operator' || clean === 'queue') return 'operator-incidents';
    return 'operator-incidents';
  }

  // Citizen access: citizen portal / report view
  if (role === 'ROLE_USER') {
    if (clean === 'citizen-report' || clean === 'citizen' || clean === 'report') return 'citizen-report';
    return 'citizen-report';
  }

  return 'landing';
};

const getValidStoredToken = (): string | null => {
  const stored = localStorage.getItem('token') || localStorage.getItem('jwt_token');
  if (isTokenExpired(stored)) {
    localStorage.removeItem('token');
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user');
    return null;
  }
  return stored;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(getValidStoredToken);

  const [user, setUser] = useState<User | null>(() => {
    const validToken = getValidStoredToken();
    if (!validToken) return null;
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [currentRole, setCurrentRole] = useState<UserRole | null>(() => {
    const validToken = getValidStoredToken();
    if (!validToken) return null;
    const saved = localStorage.getItem('user');
    if (saved) {
      try {
        return getMainRole(JSON.parse(saved));
      } catch {
        return null;
      }
    }
    return null;
  });

  const [currentView, setCurrentViewState] = useState<ViewMode>(() => {
    const validToken = getValidStoredToken();
    let initialRole: UserRole | null = null;
    if (validToken) {
      const saved = localStorage.getItem('user');
      if (saved) {
        try {
          initialRole = getMainRole(JSON.parse(saved));
        } catch {
          initialRole = null;
        }
      }
    }
    const initialHash = typeof window !== 'undefined' ? window.location.hash : '';
    return resolveAuthorizedView(initialHash, initialRole);
  });

  const setCurrentView = (view: ViewMode | string) => {
    const target = resolveAuthorizedView(view, currentRole);
    setCurrentViewState(target);
    if (typeof window !== 'undefined') {
      const targetHash = '#/' + target;
      if (window.location.hash !== targetHash && window.location.hash !== '#' + target) {
        window.location.hash = targetHash;
      }
      if (view === 'home' || view === 'landing') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      }
    }
  };

  const login = (newToken: string, newUser: User) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('jwt_token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    
    const role = getMainRole(newUser) || 'ROLE_USER';
    setCurrentRole(role);

    const homeView = getDefaultHomeView(role);
    setCurrentViewState(homeView);
    if (typeof window !== 'undefined') {
      window.location.hash = '#/' + homeView;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setCurrentRole(null);
    setCurrentViewState('landing');
    if (typeof window !== 'undefined') {
      window.location.hash = '#/landing';
    }
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
    const homeView = getDefaultHomeView(role);
    setCurrentViewState(homeView);
    if (typeof window !== 'undefined') {
      window.location.hash = '#/' + homeView;
    }
  };

  // Synchronize hash with currentView and listen for browser back/forward (hashchange)
  useEffect(() => {
    const handleHashChange = () => {
      const targetHash = window.location.hash;
      const resolved = resolveAuthorizedView(targetHash, currentRole);
      setCurrentViewState(resolved);
      const canonicalHash = '#/' + resolved;
      if (window.location.hash !== canonicalHash && window.location.hash !== '#' + resolved) {
        window.history.replaceState(null, '', canonicalHash);
      }
    };

    window.addEventListener('hashchange', handleHashChange);

    // Initial normalization if hash is out of sync with currentView
    const initialCanonical = '#/' + currentView;
    if (window.location.hash !== initialCanonical && window.location.hash !== '#' + currentView) {
      window.history.replaceState(null, '', initialCanonical);
    }

    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentRole, currentView]);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  return (
    <AuthContext.Provider value={{
      token,
      user,
      isAuthenticated: !!token,
      currentRole,
      currentView,
      login,
      logout,
      setCurrentView,
      switchRole
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
