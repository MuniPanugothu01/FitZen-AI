import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Bell, Leaf } from 'lucide-react-native';
import { APP_NAME } from '@/src/constants/app';
import { DEFAULT_AVATAR, useAvatarSource } from '@/src/features/profile/hooks/useAvatarSource';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  onProfilePress?: () => void;
  onNotifyPress?: () => void;
  notificationCount?: number;
};

/**
 * Reference home header — profile | brand | notifications.
 */
export function HomeTopHeader({
  onProfilePress,
  onNotifyPress,
  notificationCount = 3,
}: Props) {
  const { colors } = useTheme();
  const avatarSource = useAvatarSource();
  const badgeLabel =
    notificationCount > 99 ? '99+' : String(notificationCount);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile"
        onPress={onProfilePress}
        hitSlop={10}
        style={styles.avatarBtn}
      >
        <View style={[styles.avatarRing, { backgroundColor: colors.surface }]}>
          <Image
            source={avatarSource}
            placeholder={DEFAULT_AVATAR}
            style={styles.avatar}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />
        </View>
      </Pressable>

      <View style={styles.brand}>
        <Text style={[styles.brandText, { color: colors.text }]}>
          {APP_NAME}
        </Text>
        <Leaf
          size={16}
          color={colors.text}
          strokeWidth={2.2}
          style={styles.leaf}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          notificationCount > 0
            ? `Notifications, ${notificationCount} unread`
            : 'Notifications'
        }
        onPress={onNotifyPress}
        hitSlop={10}
        style={styles.notifyBtn}
      >
        <View style={[styles.notifyRing, { backgroundColor: colors.surface }]}>
          <Bell size={18} color={colors.text} strokeWidth={2} />
        </View>
        {notificationCount > 0 ? (
          <View style={[styles.badge, { borderColor: colors.background }]}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 4,
    paddingBottom: 8,
  },
  avatarBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    padding: 2,
    borderWidth: 1.5,
    borderColor: '#E2F163',
    overflow: 'hidden',
    shadowColor: '#1A2E1A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  notifyBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifyRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#E2F163',
    shadowColor: '#1A2E1A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#FF3B30',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandText: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.3,
  },
  leaf: {
    marginTop: 2,
  },
});
