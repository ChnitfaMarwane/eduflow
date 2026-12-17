import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import { useThemeMode, type UiSkin } from './ThemeModeContext';
import { gamificationApi } from '../services/gamificationApi';
import type { PlayerProfile, RewardsStatus } from '../types/gamification';

interface GamificationContextValue {
  profile: PlayerProfile | null;
  rewardsStatus: RewardsStatus | null;
  refreshProfile: () => Promise<void>;
  refreshRewards: () => Promise<void>;
  applyProfileUpdate: (next: PlayerProfile) => void;
  applyRewardsUpdate: (next: RewardsStatus) => void;
  syncUiSkinPreference: (skin: UiSkin) => Promise<void>;
  claimDailyLogin: () => Promise<boolean>;
  claimActiveHour: () => Promise<boolean>;
}

const GamificationContext = createContext<GamificationContextValue | undefined>(undefined);

export function GamificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { setUiSkin } = useThemeMode();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [rewardsStatus, setRewardsStatus] = useState<RewardsStatus | null>(null);
  const lastInteractionRef = useRef<number>(Date.now());
  const isLearner = user?.role === 'LEARNER';

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    try {
      const p = await gamificationApi.getProfile();
      if (p && typeof p.xp === 'number') {
        setProfile(p);
        if (p.uiSkin === 'GAME' || p.uiSkin === 'CLASSIC') {
          setUiSkin(p.uiSkin);
        }
      }
    } catch {
      // Keep graceful fallback when backend is unreachable or during mocked unit tests
    }
  }, [user, setUiSkin]);

  const refreshRewards = useCallback(async () => {
    if (!user || !isLearner) {
      setRewardsStatus(null);
      return;
    }
    try {
      const r = await gamificationApi.getRewardsStatus();
      if (r && typeof r.activeMinutesToday === 'number') {
        setRewardsStatus(r);
      }
    } catch {
      // Ignore transient errors
    }
  }, [user, isLearner]);

  useEffect(() => {
    void refreshProfile();
    void refreshRewards();
  }, [refreshProfile, refreshRewards]);

  // Verified 60-second active learning heartbeat (LEARNER only; ONLY fires when tab is visible AND user interacted recently)
  useEffect(() => {
    if (!user || !isLearner) return;

    const markInteraction = () => {
      lastInteractionRef.current = Date.now();
    };

    window.addEventListener('pointerdown', markInteraction, { passive: true });
    window.addEventListener('keydown', markInteraction, { passive: true });
    window.addEventListener('scroll', markInteraction, { passive: true });

    const interval = window.setInterval(() => {
      const visible = document.visibilityState === 'visible';
      const recentlyInteracted = Date.now() - lastInteractionRef.current < 65_000;
      if (visible && recentlyInteracted) {
        void gamificationApi
          .sendHeartbeat(true, true)
          .then((res) => {
            if (res && typeof res.activeMinutesToday === 'number') {
              setRewardsStatus((prev) =>
                prev
                  ? {
                      ...prev,
                      activeMinutesToday: res.activeMinutesToday,
                      activeHourUnlocked: res.activeHourUnlocked,
                    }
                  : prev
              );
            }
          })
          .catch(() => {
            // Silent ignore on transient offline
          });
      }
    }, 60_000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', markInteraction);
      window.removeEventListener('keydown', markInteraction);
      window.removeEventListener('scroll', markInteraction);
    };
  }, [user, isLearner]);

  const syncUiSkinPreference = useCallback(
    async (skin: UiSkin) => {
      setUiSkin(skin);
      if (!user) return;
      try {
        const updated = await gamificationApi.updatePreferences({ uiSkin: skin });
        if (updated && typeof updated.xp === 'number') {
          setProfile(updated);
        }
      } catch {
        // Local storage still preserves skin preference
      }
    },
    [user, setUiSkin]
  );

  const claimDailyLogin = useCallback(async () => {
    try {
      const res = await gamificationApi.claimDailyLogin();
      setProfile(res.profile);
      setRewardsStatus(res.rewardsStatus);
      return true;
    } catch {
      return false;
    }
  }, []);

  const claimActiveHour = useCallback(async () => {
    try {
      const res = await gamificationApi.claimActiveHour();
      setProfile(res.profile);
      setRewardsStatus(res.rewardsStatus);
      return true;
    } catch {
      return false;
    }
  }, []);

  return (
    <GamificationContext.Provider
      value={{
        profile,
        rewardsStatus,
        refreshProfile,
        refreshRewards,
        applyProfileUpdate: setProfile,
        applyRewardsUpdate: setRewardsStatus,
        syncUiSkinPreference,
        claimDailyLogin,
        claimActiveHour,
      }}
    >
      {children}
    </GamificationContext.Provider>
  );
}

export function useGamification(): GamificationContextValue {
  const ctx = useContext(GamificationContext);
  if (!ctx) {
    throw new Error('useGamification must be used within a GamificationProvider');
  }
  return ctx;
}
