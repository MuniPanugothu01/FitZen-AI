import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  darkColors,
  lightColors,
  type ThemeColors,
  type ThemeMode,
} from '@/src/theme/tokens';
import { themeStorage } from '@/src/theme/themeStorage';

const STORAGE_KEY = 'fitzen.theme.mode';

type ThemeContextValue = {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
  setDarkMode: (enabled: boolean) => void;
  toggleDarkMode: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

type Props = {
  children: ReactNode;
};

/**
 * App-wide light/dark theme. First launch is light; a later Settings change
 * is persisted when AsyncStorage native module is available.
 */
export function ThemeProvider({ children }: Props) {
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    let mounted = true;
    themeStorage
      .getItem(STORAGE_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === 'light' || stored === 'dark') {
          setModeState(stored);
        }
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    themeStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const setDarkMode = useCallback(
    (enabled: boolean) => {
      setMode(enabled ? 'dark' : 'light');
    },
    [setMode],
  );

  const toggleDarkMode = useCallback(() => {
    setMode(mode === 'dark' ? 'light' : 'dark');
  }, [mode, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === 'dark',
      colors: mode === 'dark' ? darkColors : lightColors,
      setMode,
      setDarkMode,
      toggleDarkMode,
    }),
    [mode, setMode, setDarkMode, toggleDarkMode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
