import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest, clearAuthTokens, getAccessToken, getRefreshToken, setAuthTokens } from '../services/apiClient';
import type { AuthTokenResponse, UserProfile } from '../types/eduflow';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string, establishmentCode?: string) => Promise<UserProfile>;
  register: (fullName: string, email: string, password: string, preferredLanguage: 'en' | 'fr') => Promise<UserProfile>;
  logout: () => Promise<void>;
  syncLanguagePreference: (lang: 'en' | 'fr') => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    if (!getAccessToken() && !getRefreshToken()) {
      setLoading(false);
      return;
    }
    try {
      const profile = await apiRequest<UserProfile>('/api/v1/auth/me');
      setUser(profile);
    } catch {
      clearAuthTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCurrentUser();
  }, [loadCurrentUser]);

  const login = async (email: string, password: string, establishmentCode?: string) => {
    const res = await apiRequest<AuthTokenResponse>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password, establishmentCode }),
      },
      false
    );
    setAuthTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const register = async (
    fullName: string,
    email: string,
    password: string,
    preferredLanguage: 'en' | 'fr'
  ) => {
    const res = await apiRequest<AuthTokenResponse>(
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password, preferredLanguage }),
      },
      false
    );
    setAuthTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        await apiRequest<void>(
          '/api/v1/auth/logout',
          { method: 'POST', body: JSON.stringify({ refreshToken }) },
          false
        );
      } catch {
        // ignore network error on logout
      }
    }
    clearAuthTokens();
    setUser(null);
  };

  const syncLanguagePreference = async (lang: 'en' | 'fr') => {
    await i18n.changeLanguage(lang);
    if (user) {
      try {
        const updated = await apiRequest<UserProfile>('/api/v1/auth/me/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: lang }),
        });
        setUser(updated);
      } catch {
        // keep local language switch even if offline
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, syncLanguagePreference }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
