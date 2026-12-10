import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Apple,
  Dumbbell,
  Home,
  Sparkles,
  UserRoundSearch,
  type LucideIcon,
} from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import { withNavLock } from '@/src/utils/safeNavigation';

const BAR_HEIGHT = 72;
const SIDE_INSET = 22;

type TabRoute = {
  key: string;
  name: string;
};

type HomeTabBarProps = {
  state: {
    index: number;
    routes: TabRoute[];
  };
  navigateToTab: (routeKey: string) => void;
};

const TABS: {
  name: string;
  label: string;
  Icon: LucideIcon;
}[] = [
  { name: 'home', label: 'Home', Icon: Home },
  { name: 'food', label: 'Nutrition', Icon: Apple },
  { name: 'ai-coach', label: 'AI Coach', Icon: Sparkles },
  { name: 'workout', label: 'Workout', Icon: Dumbbell },
  { name: 'coach', label: 'Get Coach', Icon: UserRoundSearch },
];

/**
 * Floating black pill tab bar — active white chip with icon + label.
 */
export function HomeTabBar({ state, navigateToTab }: HomeTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const bottomPad = Math.max(insets.bottom, 14);
  const focused = state.routes[state.index]?.name;

  const goTo = (routeName: string) => {
    withNavLock(() => {
      const route = state.routes.find((item) => item.name === routeName);
      if (route) navigateToTab(route.key);
    });
  };

  // Full-screen AI Coach — hide floating tab bar on this route.
  if (focused === 'ai-coach') {
    return null;
  }

  return (
    <View style={[styles.wrap, { paddingBottom: bottomPad }]}>
      <View style={[styles.bar, { backgroundColor: colors.tabBar }]}>
        {TABS.map((tab) => {
          const active = focused === tab.name;
          const Icon = tab.Icon;

          return (
            <Pressable
              key={tab.name}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              onPress={() => goTo(tab.name)}
              style={[
                styles.item,
                active
                  ? [styles.itemActive, { backgroundColor: colors.tabActive }]
                  : [styles.itemIdle, { backgroundColor: colors.tabIdle }],
              ]}
            >
              {active ? (
                <View
                  style={[
                    styles.activeIconWrap,
                    { backgroundColor: colors.tabBar },
                  ]}
                >
                  <Icon
                    size={16}
                    color={colors.tabIconActive}
                    strokeWidth={2.4}
                  />
                </View>
              ) : (
                <Icon size={22} color={colors.iconMuted} strokeWidth={2.1} />
              )}
              {active ? (
                <Text
                  style={[styles.activeLabel, { color: colors.tabActiveText }]}
                >
                  {tab.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: SIDE_INSET,
  },
  bar: {
    minHeight: BAR_HEIGHT,
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: '#000000',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  item: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIdle: {
    width: 48,
    borderRadius: 24,
  },
  itemActive: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    gap: 6,
    borderRadius: 999,
    minWidth: 0,
    flexShrink: 0,
  },
  activeIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
});
