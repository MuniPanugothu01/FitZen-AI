import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BadgeCheck,
  Pencil,
  Settings,
  Trophy,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { ONBOARDING_START_ROUTE } from '@/src/features/auth/utils/postAuthRoute';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { GOAL_LABELS, profileDetailSections } from '@/src/features/profile/utils/profileFormat';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { describeApiError } from '@/src/lib/api/errors';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';
import { safeNavigate, safePush } from '@/src/utils/safeNavigation';

type ProfileTab = 'details' | 'challenge' | 'badge';

const TABS: {
  id: ProfileTab;
  label: string;
  Icon: LucideIcon;
}[] = [
  { id: 'details', label: 'Details', Icon: UserRound },
  { id: 'challenge', label: 'Challenge', Icon: Zap },
  { id: 'badge', label: 'Badge', Icon: Trophy },
];

/**
 * Profile screen — same layout; shows the signed-in user's saved profile
 * and server-calculated targets.
 */
export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { status, profile, targets, error, fromCache, refresh } = useProfile();
  const [tab, setTab] = useState<ProfileTab>('details');
  const styles = createStyles(colors);
  const { refreshControl } = usePullToRefresh(() => refresh({ force: true }));

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const sections = useMemo(
    () => (profile && targets ? profileDetailSections({ profile, targets }, { fromCache }) : []),
    [profile, targets, fromCache],
  );

  const name = profile?.displayName ?? user?.displayName ?? '';
  const subtitle = profile
    ? `${GOAL_LABELS[profile.fitnessGoal]} · ${profile.ageYears} years`
    : (user?.email ?? '');

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Text style={styles.topTitle}>My profile</Text>
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => safePush('/settings')}
            style={styles.iconBtn}
          >
            <Settings size={18} color={colors.text} strokeWidth={2.1} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 12) + 120 },
        ]}
      >
        <View style={styles.avatarWrap}>
          <Image
            source={require('../../../../assets/avatars/dummy-user.jpg')}
            style={styles.avatar}
            contentFit="cover"
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={() => safePush('/edit-profile')}
          disabled={!profile}
          style={styles.nameRow}
        >
          <Text style={styles.name}>{name || ' '}</Text>
          {user?.emailVerified ? (
            <BadgeCheck size={22} color={colors.text} fill={colors.primary} strokeWidth={2} />
          ) : null}
          {profile ? <Pencil size={16} color={colors.textMuted} strokeWidth={2.2} /> : null}
        </Pressable>
        <Text style={styles.stats}>{subtitle}</Text>

        <View style={styles.tabsRow}>
          {TABS.map((item) => {
            const active = tab === item.id;
            const Icon = item.Icon;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(item.id)}
                style={[styles.tabChip, active && styles.tabChipActive]}
              >
                <Icon
                  size={15}
                  color={active ? colors.primaryForeground : colors.text}
                  strokeWidth={2.2}
                />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab !== 'details' ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {tab === 'challenge' ? 'No challenges yet' : 'No badges earned yet'}
            </Text>
          </View>
        ) : status === 'loading' || status === 'signedOut' ? (
          <View style={styles.emptyCard}>
            <ActivityIndicator color={colors.text} />
            <Text style={[styles.emptyText, styles.gapTop]}>Loading your profile…</Text>
          </View>
        ) : status === 'missing' ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Your profile isn&apos;t set up yet.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => safeNavigate(ONBOARDING_START_ROUTE)}
              style={[styles.actionBtn, styles.gapTop]}
            >
              <Text style={styles.actionText}>Finish setup</Text>
            </Pressable>
          </View>
        ) : status === 'error' ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{describeApiError(error)}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refresh({ force: true })}
              style={[styles.actionBtn, styles.gapTop]}
            >
              <Text style={styles.actionText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.sections}>
            {error || fromCache ? (
              <Text style={styles.staleNote}>
                {error ? "Couldn't refresh. " : ''}Showing your last saved profile.
              </Text>
            ) : null}
            {sections.map((section) => (
              <View key={section.title} style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>{section.title}</Text>
                {section.rows.map((row) => (
                  <View key={row.label} style={styles.row}>
                    <Text style={styles.rowLabel}>{row.label}</Text>
                    <Text style={styles.rowValue}>{row.value}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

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
      paddingHorizontal: 18,
      marginBottom: 18,
    },
    topTitle: {
      fontSize: 22,
      lineHeight: 28,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      paddingHorizontal: 16,
    },
    avatarWrap: {
      alignSelf: 'center',
      width: 108,
      height: 108,
      borderRadius: 54,
      overflow: 'hidden',
      marginBottom: 14,
      borderWidth: 2,
      borderColor: colors.border,
    },
    avatar: {
      width: '100%',
      height: '100%',
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginBottom: 6,
    },
    name: {
      fontSize: 22,
      lineHeight: 28,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    stats: {
      textAlign: 'center',
      fontSize: 14,
      lineHeight: 19,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
      marginBottom: 20,
    },
    tabsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 18,
    },
    tabChip: {
      flex: 1,
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: colors.chip,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 8,
    },
    tabChipActive: {
      backgroundColor: colors.primary,
    },
    tabLabel: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    tabLabelActive: {
      color: colors.primaryForeground,
    },
    sections: {
      gap: 14,
    },
    staleNote: {
      fontSize: 12,
      lineHeight: 16,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
      textAlign: 'center',
    },
    sectionCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    sectionTitle: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
      marginBottom: 8,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 6,
    },
    rowLabel: {
      fontSize: 13,
      lineHeight: 18,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
    rowValue: {
      flex: 1,
      textAlign: 'right',
      fontSize: 13,
      lineHeight: 18,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      paddingVertical: 36,
      paddingHorizontal: 20,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 14,
      lineHeight: 19,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
      textAlign: 'center',
    },
    gapTop: {
      marginTop: 12,
    },
    actionBtn: {
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 999,
      backgroundColor: colors.primary,
    },
    actionText: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_700Bold',
      color: colors.primaryForeground,
    },
  });
}
