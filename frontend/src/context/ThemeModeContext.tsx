import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type UiSkin = 'GAME' | 'CLASSIC';

export const UI_SKIN_STORAGE_KEY = 'eduflow_ui_skin';

interface ThemeModeContextValue {
  uiSkin: UiSkin;
  isGameSkin: boolean;
  /** Alias kept for backwards compatibility across existing modules */
  isGameMode: boolean;
  setUiSkin: (skin: UiSkin) => void;
  toggleUiSkin: () => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(undefined);

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    if (window.localStorage && typeof window.localStorage.getItem === 'function') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readInitialSkin(): UiSkin {
  const storage = getSafeStorage();
  if (!storage) return 'GAME';
  const saved = storage.getItem(UI_SKIN_STORAGE_KEY);
  return saved === 'CLASSIC' ? 'CLASSIC' : 'GAME';
}

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [uiSkin, setUiSkinState] = useState<UiSkin>(readInitialSkin);

  useEffect(() => {
    const attrValue = uiSkin === 'GAME' ? 'game' : 'classic';
    document.documentElement.setAttribute('data-ui-skin', attrValue);
    document.body.classList.remove('skin-game', 'skin-classic');
    document.body.classList.add(uiSkin === 'GAME' ? 'skin-game' : 'skin-classic');

    const storage = getSafeStorage();
    if (storage) {
      storage.setItem(UI_SKIN_STORAGE_KEY, uiSkin);
    }
  }, [uiSkin]);

  const setUiSkin = useCallback((next: UiSkin) => setUiSkinState(next), []);
  const toggleUiSkin = useCallback(
    () => setUiSkinState((prev) => (prev === 'GAME' ? 'CLASSIC' : 'GAME')),
    []
  );

  return (
    <ThemeModeContext.Provider
      value={{
        uiSkin,
        isGameSkin: uiSkin === 'GAME',
        isGameMode: uiSkin === 'GAME',
        setUiSkin,
        toggleUiSkin,
      }}
    >
      {children}
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode(): ThemeModeContextValue {
  const ctx = useContext(ThemeModeContext);
  if (!ctx) {
    throw new Error('useThemeMode must be used within a ThemeModeProvider');
  }
  return ctx;
}
