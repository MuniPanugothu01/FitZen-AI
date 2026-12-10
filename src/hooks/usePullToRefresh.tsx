import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl } from 'react-native';
import { useTheme } from '@/src/theme/ThemeContext';

const MIN_SPINNER_MS = 800;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Pull-to-refresh for scroll views. Pass `refreshControl` to the ScrollView;
 * `refreshKey` bumps after each refresh so screens can remount time-based or
 * animated content.
 */
export function usePullToRefresh(onRefresh?: () => Promise<unknown> | void) {
  const { colors, isDark } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const callback = useRef(onRefresh);
  useEffect(() => {
    callback.current = onRefresh;
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([callback.current?.(), wait(MIN_SPINNER_MS)]);
    } finally {
      setRefreshKey((key) => key + 1);
      setRefreshing(false);
    }
  }, []);

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={handleRefresh}
      tintColor={isDark ? colors.primary : colors.text}
      colors={[colors.primaryForeground]}
      progressBackgroundColor={colors.primary}
    />
  );

  return { refreshing, refreshKey, refreshControl };
}
