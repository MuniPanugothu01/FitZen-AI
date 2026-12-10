import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutAnimation,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Apple,
  ChevronLeft,
  Droplet,
  Dumbbell,
  Flame,
  Footprints,
  Moon,
  Trash2,
  Trophy,
  type LucideIcon,
} from 'lucide-react-native';
import {
  markNotificationRead,
  removeNotification,
  useNotifications,
  type AppNotification,
  type NotificationIcon,
} from '@/src/features/notifications/data/notificationsStore';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';

const BELL_RATIO = 414 / 478;
const UNREAD_DOT = '#FF3B30';
const DELETE_RED = '#FF3B30';
const DELETE_WIDTH = 88;
const FULL_SWIPE_RATIO = 0.55;

const ICONS: Record<NotificationIcon, { Icon: LucideIcon; color: string }> = {
  workout: { Icon: Dumbbell, color: '#C6E65A' },
  water: { Icon: Droplet, color: '#4DA3FF' },
  streak: { Icon: Flame, color: '#FF8A3D' },
  trophy: { Icon: Trophy, color: '#FFC83D' },
  meal: { Icon: Apple, color: '#FF5A6E' },
  steps: { Icon: Footprints, color: '#3DDC84' },
  sleep: { Icon: Moon, color: '#A78BFA' },
};

const SECTIONS: { key: AppNotification['section']; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
];

/**
 * Notifications — grouped list when there are items, sleepy bell when empty.
 */
export function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { notifications, unreadCount } = useNotifications();
  const isEmpty = notifications.length === 0;
  const [openId, setOpenId] = useState<string | null>(null);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const { refreshControl } = usePullToRefresh(() => setOpenId(null));

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 10),
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={goBack}
          style={[
            styles.backBtn,
            {
              backgroundColor: isDark ? colors.surfaceElevated : colors.chip,
              borderColor: colors.border,
            },
          ]}
        >
          <ChevronLeft size={20} color={colors.text} strokeWidth={2.2} />
        </Pressable>
        <View style={styles.titleRow}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Notifications
          </Text>
          {unreadCount > 0 ? (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{unreadCount}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {isEmpty ? (
        <ScrollView
          contentContainerStyle={styles.emptyScroll}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          <EmptyState bottomInset={insets.bottom} />
        </ScrollView>
      ) : (
        <ScrollView
          scrollEnabled={scrollEnabled}
          onScrollBeginDrag={() => setOpenId(null)}
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16) + 24,
          }}
        >
          {SECTIONS.map(({ key, label }) => {
            const items = notifications.filter((n) => n.section === key);
            if (items.length === 0) return null;
            return (
              <View key={key}>
                <Text
                  style={[styles.sectionLabel, { color: colors.textMuted }]}
                >
                  {label}
                </Text>
                {items.map((item, index) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    isOpen={openId === item.id}
                    onOpenChange={setOpenId}
                    onSwipeActive={(active) => setScrollEnabled(!active)}
                    showDivider={
                      index < items.length - 1 &&
                      item.unread === items[index + 1].unread
                    }
                  />
                ))}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

function NotificationRow({
  item,
  showDivider,
  isOpen,
  onOpenChange,
  onSwipeActive,
}: {
  item: AppNotification;
  showDivider: boolean;
  isOpen: boolean;
  onOpenChange: (id: string | null) => void;
  onSwipeActive: (active: boolean) => void;
}) {
  const { colors, isDark } = useTheme();
  const { Icon, color } = ICONS[item.icon];
  const unreadBg = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.045)';

  const [translateX] = useState(() => new Animated.Value(0));
  const offset = useRef(0);
  const rowWidth = useRef(0);
  const deleting = useRef(false);

  const springTo = (toValue: number) => {
    offset.current = toValue;
    Animated.spring(translateX, {
      toValue,
      useNativeDriver: true,
      damping: 22,
      stiffness: 220,
      mass: 0.8,
    }).start();
  };

  const deleteRow = () => {
    if (deleting.current) return;
    deleting.current = true;
    Animated.timing(translateX, {
      toValue: -(rowWidth.current || 500),
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      onOpenChange(null);
      removeNotification(item.id);
    });
  };

  useEffect(() => {
    if (!isOpen && offset.current !== 0 && !deleting.current) {
      offset.current = 0;
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 220,
        mass: 0.8,
      }).start();
    }
  }, [isOpen, translateX]);

  const handlers = useRef<{
    deleteRow: () => void;
    springTo: (v: number) => void;
    onOpenChange: (id: string | null) => void;
    onSwipeActive: (active: boolean) => void;
  }>(null);
  useEffect(() => {
    handlers.current = { deleteRow, springTo, onOpenChange, onSwipeActive };
  });

  // Refs are only read inside the gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        translateX.stopAnimation((value) => {
          offset.current = value;
        });
        handlers.current?.onSwipeActive(true);
      },
      onPanResponderMove: (_, g) => {
        const next = Math.min(0, offset.current + g.dx);
        translateX.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        const h = handlers.current;
        if (!h) return;
        h.onSwipeActive(false);
        const position = Math.min(0, offset.current + g.dx);
        const width = rowWidth.current || 360;
        if (position < -width * FULL_SWIPE_RATIO || g.vx < -1.6) {
          h.deleteRow();
        } else if (position < -DELETE_WIDTH / 2 || g.vx < -0.5) {
          h.springTo(-DELETE_WIDTH);
          h.onOpenChange(item.id);
        } else {
          h.springTo(0);
          h.onOpenChange(null);
        }
      },
      onPanResponderTerminate: () => {
        handlers.current?.onSwipeActive(false);
        handlers.current?.springTo(0);
      },
    }),
  );

  const iconScale = translateX.interpolate({
    inputRange: [-DELETE_WIDTH, -DELETE_WIDTH / 3, 0],
    outputRange: [1, 0.6, 0.6],
    extrapolate: 'clamp',
  });
  const iconOpacity = translateX.interpolate({
    inputRange: [-DELETE_WIDTH, -24, 0],
    outputRange: [1, 0, 0],
    extrapolate: 'clamp',
  });

  const onRowPress = () => {
    if (offset.current !== 0) {
      springTo(0);
      onOpenChange(null);
      return;
    }
    markNotificationRead(item.id);
  };

  return (
    <View
      style={styles.swipeWrap}
      onLayout={(e) => {
        rowWidth.current = e.nativeEvent.layout.width;
      }}
    >
      <View style={styles.deleteLayer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete notification"
          onPress={deleteRow}
          style={styles.deleteBtn}
        >
          <Animated.View
            style={{ opacity: iconOpacity, transform: [{ scale: iconScale }] }}
          >
            <Trash2 size={22} color="#FFFFFF" strokeWidth={2.2} />
          </Animated.View>
        </Pressable>
      </View>

      <Animated.View
        {...pan.panHandlers}
        style={[
          { backgroundColor: colors.background },
          { transform: [{ translateX }] },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.unread ? 'Unread. ' : ''}${item.message}`}
          accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'delete') deleteRow();
          }}
          onPress={onRowPress}
          style={[
            styles.row,
            { backgroundColor: item.unread ? unreadBg : 'transparent' },
          ]}
        >
          <View
            style={[
              styles.iconTile,
              {
                backgroundColor: isDark ? '#1C1C1E' : '#141414',
                borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'transparent',
              },
            ]}
          >
            <Icon size={22} color={color} strokeWidth={2.3} fill={color} />
          </View>

          <Text
            style={[styles.message, { color: colors.text }]}
            numberOfLines={3}
          >
            {item.message}
          </Text>

          <View style={styles.dotSlot}>
            {item.unread ? <View style={styles.dot} /> : null}
          </View>

          {showDivider ? (
            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />
          ) : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

function EmptyState({ bottomInset }: { bottomInset: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.empty, { paddingBottom: Math.max(bottomInset, 16) + 60 }]}
    >
      <Image
        source={require('../../../../assets/images/notifications/bell-empty.png')}
        contentFit="contain"
        style={styles.bell}
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.emptyTitle, { color: colors.text }]}>
        No notifications
      </Text>
      <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
        It&apos;s a little quiet around these parts right now.{'\n'}Enjoy the
        zen.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: UNREAD_DOT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
  headerSpacer: {
    width: 42,
  },
  sectionLabel: {
    marginTop: 18,
    marginBottom: 10,
    paddingHorizontal: 20,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  swipeWrap: {
    overflow: 'hidden',
  },
  deleteLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: DELETE_RED,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  deleteBtn: {
    width: DELETE_WIDTH,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_500Medium',
  },
  dotSlot: {
    width: 10,
    alignItems: 'center',
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: UNREAD_DOT,
  },
  divider: {
    position: 'absolute',
    left: 80,
    right: 20,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  emptyScroll: {
    flexGrow: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  bell: {
    width: 150,
    height: 150 / BELL_RATIO,
    marginBottom: 36,
  },
  emptyTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
  },
  emptySubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
});
