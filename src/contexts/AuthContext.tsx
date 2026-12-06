import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { User } from '@/lib/types';

type Profile = {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  profile_image_url?: string;
  tier: User['tier'];
  subscription_status: User['subscriptionStatus'];
  subscription_end_date?: string;
  referral_code: string;
  referral_earnings_this_month?: number | string;
  referral_earnings_lifetime?: number | string;
  total_referrals?: number;
  role: User['role'];
  created_at?: string;
};

interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  referralCode?: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapProfile(profile: Profile): User {
  return {
    id: profile.id,
    email: profile.email,
    phone: profile.phone,
    firstName: profile.first_name || '',
    lastName: profile.last_name || '',
    profileImageUrl: profile.profile_image_url,
    tier: profile.tier,
    subscriptionStatus: profile.subscription_status,
    subscriptionEndDate: profile.subscription_end_date,
    referralCode: profile.referral_code,
    referralEarningsThisMonth: Number(profile.referral_earnings_this_month ?? 0),
    referralEarningsLifetime: Number(profile.referral_earnings_lifetime ?? 0),
    totalReferrals: profile.total_referrals ?? 0,
    role: profile.role,
    createdAt: profile.created_at || '',
  };
}

let pendingRefresh: Promise<{ accessToken: string }> | undefined;
function refreshSession() {
  pendingRefresh ??= api.post<{ accessToken: string }>('/auth/refresh-token')
    .finally(() => { pendingRefresh = undefined; });
  return pendingRefresh;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isInitializing, setInitializing] = useState(true);
  const generation = useRef(0);

  const loadProfile = useCallback(async (accessToken: string, version: number) => {
    const { user: profile } = await api.get<{ user: Profile }>('/users/profile', accessToken);
    if (generation.current === version) {
      setUser(mapProfile(profile));
      setToken(accessToken);
    }
  }, []);

  useEffect(() => {
    const version = generation.current;
    let active = true;
    const refresh = async () => {
      try {
        const { accessToken } = await refreshSession();
        if (active && generation.current === version) await loadProfile(accessToken, version);
      } catch (error) {
        if (active && generation.current === version && error instanceof ApiError && error.status === 401) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setInitializing(false);
      }
    };
    if (isInitializing) void refresh();
    const timer = token ? window.setInterval(refresh, 12 * 60_000) : undefined;
    const onFocus = () => { if (token && document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [isInitializing, loadProfile, token]);

  const authenticate = useCallback(async (endpoint: string, body: unknown) => {
    const version = ++generation.current;
    const result = await api.post<{ accessToken: string; user: Profile }>(endpoint, body);
    if (generation.current !== version) return;
    setToken(result.accessToken);
    setUser(mapProfile(result.user));
    setInitializing(false);
    await loadProfile(result.accessToken, version).catch(() => {});
  }, [loadProfile]);

  const login = useCallback((email: string, password: string) =>
    authenticate('/auth/login', { email, password }), [authenticate]);

  const register = useCallback((data: RegisterData) => authenticate('/auth/register', {
    email: data.email, password: data.password, first_name: data.firstName,
    last_name: data.lastName, referral_code: data.referralCode,
  }), [authenticate]);

  const logout = useCallback(async () => {
    await api.post('/auth/logout');
    generation.current += 1;
    setUser(null);
    setToken(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (token) await loadProfile(token, generation.current);
  }, [loadProfile, token]);

  return (
    <AuthContext.Provider value={{
      user, token, isInitializing, isLoggedIn: Boolean(user), isAdmin: user?.role === 'admin',
      login, register, logout, refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
