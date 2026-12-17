import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type UiMode = 'game' | 'academic';

const THEME_STORAGE_KEY = 'eduflow_ui_mode';

interface ThemeModeContextValue {
  mode: UiMode;
  isGameMode: boolean;
  toggleMode: () => void;
  setMode: (mode: UiMode) => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(undefined);

function getSafeStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    if (window.localStorage && typeof window.localStorage.getItem === 'function') {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readInitialMode(): UiMode {
  const storage = getSafeStorage();
  if (!storage) {
    return 'game';
  }
  const saved = storage.getItem(THEME_STORAGE_KEY);
  return saved === 'academic' ? 'academic' : 'game';
}

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<UiMode>(readInitialMode);

  useEffect(() => {
    document.body.classList.remove('mode-game', 'mode-academic');
    document.body.classList.add(mode === 'game' ? 'mode-game' : 'mode-academic');
    const storage = getSafeStorage();
    if (storage) {
      storage.setItem(THEME_STORAGE_KEY, mode);
    }
  }, [mode]);

  const setMode = (next: UiMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'game' ? 'academic' : 'game'));

  return (
    <ThemeModeContext.Provider
      value={{
        mode,
        isGameMode: mode === 'game',
        toggleMode,
        setMode,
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
