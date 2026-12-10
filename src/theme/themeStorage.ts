type ThemeStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

const memory = new Map<string, string>();

const memoryStorage: ThemeStorage = {
  getItem: async (key) => memory.get(key) ?? null,
  setItem: async (key, value) => {
    memory.set(key, value);
  },
};

/**
 * AsyncStorage throws at import time when the native module is missing
 * (stale expo-dev-client). Fall back to in-memory so theme still works.
 */
function createThemeStorage(): ThemeStorage {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-async-storage/async-storage') as {
      default?: ThemeStorage;
      getItem?: ThemeStorage['getItem'];
      setItem?: ThemeStorage['setItem'];
    };
    const store = mod.default ?? mod;
    if (typeof store.getItem !== 'function' || typeof store.setItem !== 'function') {
      return memoryStorage;
    }
    return {
      getItem: (key) => store.getItem!(key),
      setItem: (key, value) => store.setItem!(key, value),
    };
  } catch {
    return memoryStorage;
  }
}

export const themeStorage = createThemeStorage();
