import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Permission, UserRole } from '@vyapaarlens/shared';
import { api, getStoredTokens, setStoredSession } from '../lib/api';
import type { UILang } from '../lib/i18n';

export interface ActiveBusiness {
  id: string;
  name: string;
  slug: string;
  category: string;
  city: string;
  status: string;
  onboardingStep: number;
  onboardingCompleted: boolean;
  role: UserRole;
  isDemo: boolean;
}

export interface MembershipSummary {
  businessId: string;
  role: UserRole;
  business: Omit<ActiveBusiness, 'role'>;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobile?: string | null;
  isPlatformAdmin: boolean;
  preferredLang: UILang;
}

interface AuthContextValue {
  loading: boolean;
  user: AuthUser | null;
  activeBusiness: ActiveBusiness | null;
  memberships: MembershipSummary[];
  permissions: Permission[];
  lang: UILang;
  can: (perm: Permission) => boolean;
  refreshMe: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ isPlatformAdmin: boolean; hasBusiness: boolean }>;
  registerBusiness: (payload: Record<string, unknown>) => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
  setLanguage: (lang: UILang) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeBusiness, setActiveBusiness] = useState<ActiveBusiness | null>(null);
  const [memberships, setMemberships] = useState<MembershipSummary[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [lang, setLang] = useState<UILang>('en');

  const refreshMe = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setActiveBusiness(null);
      setMemberships([]);
      setPermissions([]);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me');
      const data = res.data.data;
      setUser(data.user);
      setMemberships(data.memberships || []);
      setActiveBusiness(data.activeBusiness || null);
      setPermissions(data.permissions || []);
      setLang((data.user?.preferredLang as UILang) || 'en');
      if (data.activeBusiness?.id) {
        setStoredSession({ activeBusinessId: data.activeBusiness.id });
      }
    } catch {
      setStoredSession({ accessToken: null, refreshToken: null, activeBusinessId: null });
      setUser(null);
      setActiveBusiness(null);
      setMemberships([]);
      setPermissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    const data = res.data.data;
    setStoredSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      activeBusinessId: data.activeBusiness?.id || null,
    });
    setUser(data.user);
    setMemberships(data.memberships || []);
    setActiveBusiness(data.activeBusiness || null);
    setPermissions(data.permissions || []);
    setLang((data.user?.preferredLang as UILang) || 'en');
    return {
      isPlatformAdmin: Boolean(data.user?.isPlatformAdmin),
      hasBusiness: Boolean(data.activeBusiness),
    };
  };

  const registerBusiness = async (payload: Record<string, unknown>) => {
    const res = await api.post('/auth/register', payload);
    const data = res.data.data;
    setStoredSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      activeBusinessId: data.activeBusiness.id,
    });
    setUser(data.user);
    setActiveBusiness(data.activeBusiness);
    setMemberships([
      {
        businessId: data.activeBusiness.id,
        role: 'BUSINESS_OWNER',
        business: data.activeBusiness,
      },
    ]);
    setPermissions(data.permissions || []);
  };

  const switchBusiness = async (businessId: string) => {
    setStoredSession({ activeBusinessId: businessId });
    await refreshMe();
  };

  const setLanguage = async (nextLang: UILang) => {
    setLang(nextLang);
    try {
      await api.patch('/auth/preferences', { preferredLang: nextLang });
    } catch {
      // keep local preference even if offline
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error during logout
    }
    setStoredSession({ accessToken: null, refreshToken: null, activeBusinessId: null });
    setUser(null);
    setActiveBusiness(null);
    setMemberships([]);
    setPermissions([]);
  };

  const can = useCallback(
    (perm: Permission) => permissions.includes(perm),
    [permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        loading,
        user,
        activeBusiness,
        memberships,
        permissions,
        lang,
        can,
        refreshMe,
        login,
        registerBusiness,
        switchBusiness,
        setLanguage,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
