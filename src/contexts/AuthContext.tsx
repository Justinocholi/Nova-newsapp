import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { User } from '@/lib/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
}

interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  referralCode?: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_USER: User = {
  id: 'user-demo-1',
  email: 'demo@novanews.ng',
  firstName: 'Chisom',
  lastName: 'Okafor',
  tier: 'silver',
  subscriptionStatus: 'active',
  subscriptionEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  referralCode: 'CHISOM2025',
  referralEarningsThisMonth: 1500,
  referralEarningsLifetime: 12750,
  totalReferrals: 17,
  role: 'user',
  createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
};

const ADMIN_USER: User = {
  ...DEMO_USER,
  id: 'admin-1',
  email: 'admin@novanews.ng',
  firstName: 'Admin',
  lastName: 'Nova',
  role: 'admin',
  tier: 'gold',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  // Stays true until localStorage is read; guards protected routes from
  // redirecting before the persisted session is restored.
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('nova_token');
    const savedUser = localStorage.getItem('nova_user');
    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('nova_token');
        localStorage.removeItem('nova_user');
      }
    }
    setIsInitializing(false);
  }, []);

  const login = useCallback(async (email: string, _password: string) => {
    // In production, this would call the API. Using mock auth for demo.
    await new Promise(resolve => setTimeout(resolve, 800));

    const loggedInUser = email.includes('admin') ? ADMIN_USER : { ...DEMO_USER, email };
    const mockToken = `mock_jwt_${Date.now()}`;

    setUser(loggedInUser);
    setToken(mockToken);
    localStorage.setItem('nova_token', mockToken);
    localStorage.setItem('nova_user', JSON.stringify(loggedInUser));
  }, []);

  const register = useCallback(async (data: RegisterData) => {
    await new Promise(resolve => setTimeout(resolve, 1000));

    const newUser: User = {
      id: `user-${Date.now()}`,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      tier: 'free',
      subscriptionStatus: 'inactive',
      referralCode: `${data.firstName.toUpperCase()}${Date.now().toString().slice(-4)}`,
      referralEarningsThisMonth: 0,
      referralEarningsLifetime: 0,
      totalReferrals: 0,
      role: 'user',
      createdAt: new Date().toISOString(),
    };

    const mockToken = `mock_jwt_${Date.now()}`;
    setUser(newUser);
    setToken(mockToken);
    localStorage.setItem('nova_token', mockToken);
    localStorage.setItem('nova_user', JSON.stringify(newUser));
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('nova_token');
    localStorage.removeItem('nova_user');
  }, []);

  const updateUser = useCallback((updates: Partial<User>) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      localStorage.setItem('nova_user', JSON.stringify(updated));
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      token,
      isLoggedIn: !!user,
      isAdmin: user?.role === 'admin',
      isInitializing,
      login,
      register,
      logout,
      updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
