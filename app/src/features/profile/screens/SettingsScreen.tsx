import { useState, type ReactNode } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BellOff,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleUserRound,
  Info,
  Languages,
  LogOut,
  Moon,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import {
  ActivatePlanLockIcon,
  RemindersClockIcon,
  StreaksRocketIcon,
} from '@/src/features/profile/components/SettingsMenuIcons';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { DEFAULT_AVATAR, useAvatarSource } from '@/src/features/profile/hooks/useAvatarSource';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';
import { safePush } from '@/src/utils/safeNavigation';

type RowIcon = LucideIcon | ((props: { size?: number; color?: string; strokeWidth?: number }) => ReactNode);

type LinkRow = {
  label: string;
  Icon: RowIcon;
  href?: Href;
};

/**
 * Settings screen — themed grouped list; Dark mode toggle is wired.
 */
export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark, setDarkMode } = useTheme();
  const { signOut, user } = useAuth();
  const { profile } = useProfile();
  const avatarSource = useAvatarSource();
  const [pauseNotifications, setPauseNotifications] = useState(true);
  const styles = createStyles(colors);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/profile');
  };

  const confirmLogout = () => {
    Alert.alert('Log out?', 'You will need to sign in again to continue.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          if (router.canDismiss()) router.dismissAll();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={styles.backBtn}
        >
          <ChevronLeft size={20} color={colors.text} strokeWidth={2.4} />
        </Pressable>
        <Text style={styles.topTitle}>Settings</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Pressable
          style={styles.profileCard}
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={() => safePush('/edit-profile')}
        >
          <Image
            source={avatarSource}
            placeholder={DEFAULT_AVATAR}
            style={styles.avatar}
            contentFit="cover"
          />
          <View style={styles.profileCopy}>
            <Text style={styles.profileName} numberOfLines={1}>
              {profile?.displayName ?? user?.displayName ?? ''}
            </Text>
            <Text style={styles.profileHandle} numberOfLines={1}>
              {user?.email ?? ''}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.text} strokeWidth={2.2} />
        </Pressable>

        <View style={styles.group}>
          <ToggleRow
            label="Pause notifications"
            Icon={BellOff}
            value={pauseNotifications}
            onValueChange={setPauseNotifications}
            colors={colors}
          />
          <Divider colors={colors} />
          <LinkRowItem
            label="General settings"
            Icon={SlidersHorizontal}
            colors={colors}
          />
        </View>

        <View style={styles.group}>
          <LinkRowItem
            label="Streaks"
            Icon={StreaksRocketIcon}
            colors={colors}
            href="/habit-workout"
          />
          <Divider colors={colors} />
          <LinkRowItem
            label="Reminders"
            Icon={RemindersClockIcon}
            colors={colors}
            href="/reminders"
          />
          <Divider colors={colors} />
          <LinkRowItem label="Activate Plan" Icon={ActivatePlanLockIcon} colors={colors} />
        </View>

        <View style={styles.group}>
          <ToggleRow
            label="Dark mode"
            Icon={Moon}
            value={isDark}
            onValueChange={setDarkMode}
            colors={colors}
          />
          <Divider colors={colors} />
          <LinkRowItem label="Language" Icon={Languages} colors={colors} />
          <Divider colors={colors} />
          <LinkRowItem label="My Contact" Icon={Users} colors={colors} />
        </View>

        <View style={styles.group}>
          <LinkRowItem label="FAQ" Icon={CircleHelp} colors={colors} />
          <Divider colors={colors} />
          <LinkRowItem label="Help & Support" Icon={Info} colors={colors} />
          <Divider colors={colors} />
          <LinkRowItem
            label="Settings"
            Icon={CircleUserRound}
            colors={colors}
            href="/app-settings"
          />
        </View>
      </ScrollView>

      <View
        style={[
          styles.logoutWrap,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log out"
          onPress={confirmLogout}
          style={styles.logoutBtn}
        >
          <LogOut size={18} color={colors.danger} strokeWidth={2.3} />
          <Text style={styles.logoutText}>Log Out</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ToggleRow({
  label,
  Icon,
  value,
  onValueChange,
  colors,
}: {
  label: string;
  Icon: RowIcon;
  value: boolean;
  onValueChange: (next: boolean) => void;
  colors: ThemeColors;
}) {
  return (
    <View style={rowStyles.row}>
      <Icon size={20} color={colors.text} strokeWidth={2} />
      <Text style={[rowStyles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.track, true: colors.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={colors.track}
      />
    </View>
  );
}

function LinkRowItem({
  label,
  Icon,
  colors,
  href,
}: LinkRow & { colors: ThemeColors }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={href ? () => safePush(href) : undefined}
      style={rowStyles.row}
    >
      <Icon size={20} color={colors.text} strokeWidth={1.85} />
      <Text style={[rowStyles.rowLabel, { color: colors.text }]}>{label}</Text>
      <ChevronRight size={18} color={colors.text} strokeWidth={2.2} />
    </Pressable>
  );
}

function Divider({ colors }: { colors: ThemeColors }) {
  return (
    <View style={[rowStyles.divider, { backgroundColor: colors.border }]} />
  );
}

const rowStyles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_500Medium',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
});

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 18,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: {
      fontSize: 18,
      lineHeight: 24,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    topSpacer: {
      width: 40,
    },
    content: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      gap: 14,
    },
    logoutWrap: {
      paddingHorizontal: 16,
      paddingTop: 8,
      backgroundColor: colors.background,
    },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 14,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
    },
    profileCopy: {
      flex: 1,
      minWidth: 0,
    },
    profileName: {
      fontSize: 16,
      lineHeight: 21,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    profileHandle: {
      marginTop: 2,
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
    },
    group: {
      backgroundColor: colors.card,
      borderRadius: 18,
      overflow: 'hidden',
    },
    logoutBtn: {
      minHeight: 54,
      borderRadius: 999,
      backgroundColor: colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    logoutText: {
      fontSize: 16,
      lineHeight: 21,
      fontFamily: 'Inter_700Bold',
      color: colors.danger,
    },
  });
}
