import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserProfile, UserRole } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { authApi } from '../api/client';

export interface OnboardingData {
  role: 'farmer' | 'buyer';
  full_name: string;
  phone?: string;
  location: string;
  business_name?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** True when signed in with a real Supabase account (email/password or Google), not a demo profile */
  isRealAccount: boolean;
  /** True for a real account that has not yet chosen farmer/buyer and entered a location */
  needsOnboarding: boolean;
  login: (email: string, pass: string) => Promise<UserProfile | null>;
  loginWithGoogle: () => Promise<void>;
  /** Read the current Supabase session (e.g. after the Google redirect) and load the real profile */
  syncSession: () => Promise<UserProfile | null>;
  completeOnboarding: (data: OnboardingData) => Promise<UserProfile>;
  register: (data: {
    email: string;
    password: string;
    role: UserRole;
    fullName: string;
    phone?: string;
    location?: string;
    businessName?: string;
  }) => Promise<void>;
  quickLogin: (role: 'farmer' | 'buyer') => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_SOURCE_KEY = 'fairfarm_auth_source';

// A real profile still needs first-time setup until it has a location
// (new Google users get a placeholder "buyer" profile from the database trigger).
const profileNeedsOnboarding = (profile: UserProfile | null) => !!profile && !profile.location;

const DEMO_FARMER: UserProfile = {
  id: 'farmer-101',
  role: 'farmer',
  full_name: 'Rameshwar Patil (Farmer)',
  phone: '+91 98220 12345',
  business_name: 'Patil Organic Farms',
  location: 'Narayangaon, Junnar, Pune',
  latitude: 19.1235,
  longitude: 73.9782,
  preferred_language: 'en',
};

const DEMO_BUYER: UserProfile = {
  id: 'buyer-201',
  role: 'buyer',
  full_name: 'Sandeep Khurana (Buyer)',
  phone: '+91 98110 54321',
  business_name: 'FreshBite Retailers',
  business_type: 'retailer',
  location: 'Shivajinagar, Pune',
  latitude: 18.5314,
  longitude: 73.8446,
  preferred_language: 'en',
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRealAccount, setIsRealAccount] = useState(false);

  const storeUser = (profile: UserProfile, accessToken: string, real: boolean) => {
    setUser(profile);
    setToken(accessToken);
    setIsRealAccount(real);
    localStorage.setItem('fairfarm_user', JSON.stringify(profile));
    localStorage.setItem('fairfarm_token', accessToken);
    localStorage.setItem(AUTH_SOURCE_KEY, real ? 'supabase' : 'demo');
  };

  // Load the signed-in user's real profile from the backend (profiles table)
  const loadRealProfile = useCallback(async (accessToken: string): Promise<UserProfile | null> => {
    localStorage.setItem('fairfarm_token', accessToken);
    setToken(accessToken);
    try {
      const profile = await authApi.getMe(accessToken);
      storeUser(profile, accessToken, true);
      return profile;
    } catch (err) {
      console.error('Could not load FairFarm profile for this account:', err);
      return null;
    }
  }, []);

  const syncSession = useCallback(async (): Promise<UserProfile | null> => {
    if (!isSupabaseConfigured()) return null;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return null;
    return loadRealProfile(session.access_token);
  }, [loadRealProfile]);

  useEffect(() => {
    // 1. Restore the cached session immediately so the UI can render
    const savedUser = localStorage.getItem('fairfarm_user');
    const savedToken = localStorage.getItem('fairfarm_token');
    const savedSource = localStorage.getItem(AUTH_SOURCE_KEY);

    // Visitors start signed out. Earlier versions signed everyone into the demo farmer
    // automatically (token "demo-token-patil"); clear that leftover so they see Login instead.
    const isAutoDemoSession = savedSource !== 'supabase' && savedToken === 'demo-token-patil';
    if (isAutoDemoSession) {
      localStorage.removeItem('fairfarm_user');
      localStorage.removeItem('fairfarm_token');
      localStorage.removeItem(AUTH_SOURCE_KEY);
    } else if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
        setToken(savedToken || null);
        setIsRealAccount(savedSource === 'supabase');
      } catch (err) {
        console.error('Failed to parse cached session:', err);
      }
    }

    if (!isSupabaseConfigured()) {
      setIsLoading(false);
      return;
    }

    // 2. A live Supabase session (email/password or Google) takes priority over demo data
    let cancelled = false;
    supabase.auth.getSession()
      .then(async ({ data: { session } }) => {
        if (session?.access_token) {
          await loadRealProfile(session.access_token);
        } else if (savedSource === 'supabase' && !cancelled) {
          // The real account's session has ended: do not keep showing it as signed in
          localStorage.removeItem('fairfarm_user');
          localStorage.removeItem('fairfarm_token');
          localStorage.removeItem(AUTH_SOURCE_KEY);
          setUser(null);
          setToken(null);
          setIsRealAccount(false);
        }
      })
      .catch((err) => console.error('Could not read Supabase session:', err))
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session?.access_token) return;
      if (event === 'TOKEN_REFRESHED') {
        setToken(session.access_token);
        localStorage.setItem('fairfarm_token', session.access_token);
      } else if (event === 'SIGNED_IN') {
        // Defer the backend call: awaiting inside this callback can block Supabase's auth lock
        setTimeout(() => { loadRealProfile(session.access_token); }, 0);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [loadRealProfile]);

  const login = async (email: string, pass: string): Promise<UserProfile | null> => {
    setIsLoading(true);
    try {
      if (isSupabaseConfigured()) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
        if (data.session) {
          const profile = await loadRealProfile(data.session.access_token);
          if (profile) return profile;
        }
      }

      // Fallback when Supabase is not configured: local profile with a role guess
      const role: UserRole = email.includes('buyer') ? 'buyer' : 'farmer';
      const loggedUser: UserProfile = {
        id: `usr-${Date.now()}`,
        role,
        full_name: email.split('@')[0],
        phone: '+91 98765 43210',
        location: 'Pune, Maharashtra',
      };
      storeUser(loggedUser, localStorage.getItem('fairfarm_token') || `token-${loggedUser.id}`, false);
      return loggedUser;
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    if (!isSupabaseConfigured()) {
      throw new Error('Google sign-in is not available: Supabase is not configured.');
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
    // The browser now leaves for Google and comes back to /auth/callback
  };

  const completeOnboarding = async (data: OnboardingData): Promise<UserProfile> => {
    const accessToken = token || localStorage.getItem('fairfarm_token');
    if (!accessToken || !isRealAccount) {
      throw new Error('Please sign in again to finish setting up your account.');
    }
    const updated = await authApi.updateMe(accessToken, {
      role: data.role,
      full_name: data.full_name.trim(),
      phone: data.phone?.trim() || undefined,
      location: data.location.trim(),
      business_name: data.business_name?.trim() || undefined,
    });
    storeUser(updated, accessToken, true);
    return updated;
  };

  const register = async (data: {
    email: string;
    password: string;
    role: UserRole;
    fullName: string;
    phone?: string;
    location?: string;
    businessName?: string;
  }) => {
    setIsLoading(true);
    try {
      if (isSupabaseConfigured()) {
        const { data: signUp, error } = await supabase.auth.signUp({
          email: data.email,
          password: data.password,
          options: {
            data: {
              role: data.role,
              full_name: data.fullName,
              phone: data.phone,
            },
          },
        });
        if (error) throw error;
        if (signUp.session) {
          const accessToken = signUp.session.access_token;
          const profile = await loadRealProfile(accessToken);
          if (profile) {
            // Save the details the database trigger does not copy (location, business name)
            const updated = await authApi.updateMe(accessToken, {
              location: data.location || profile.location,
              business_name: data.businessName || profile.business_name,
            }).catch(() => profile);
            storeUser(updated, accessToken, true);
            return;
          }
        }
      }

      const newUser: UserProfile = {
        id: `usr-${Date.now()}`,
        role: data.role,
        full_name: data.fullName,
        phone: data.phone,
        business_name: data.businessName,
        location: data.location || 'Pune, Maharashtra',
      };
      storeUser(newUser, `token-${newUser.id}`, false);
    } finally {
      setIsLoading(false);
    }
  };

  // Quick switch between demo profiles for live demos
  const quickLogin = (targetRole: 'farmer' | 'buyer') => {
    if (isSupabaseConfigured()) {
      // Leave any real account so its session does not replace the demo profile on reload
      supabase.auth.signOut().catch(() => undefined);
    }
    if (targetRole === 'farmer') {
      storeUser(DEMO_FARMER, 'token-patil', false);
    } else {
      storeUser(DEMO_BUYER, 'token-khurana', false);
    }
  };

  const logout = () => {
    if (isSupabaseConfigured()) {
      supabase.auth.signOut().catch(() => undefined);
    }
    localStorage.removeItem('fairfarm_user');
    localStorage.removeItem('fairfarm_token');
    localStorage.removeItem(AUTH_SOURCE_KEY);
    setUser(null);
    setToken(null);
    setIsRealAccount(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role: user?.role || null,
        isAuthenticated: !!user,
        isLoading,
        isRealAccount,
        needsOnboarding: isRealAccount && profileNeedsOnboarding(user),
        login,
        loginWithGoogle,
        syncSession,
        completeOnboarding,
        register,
        quickLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const needsOnboardingFor = profileNeedsOnboarding;
