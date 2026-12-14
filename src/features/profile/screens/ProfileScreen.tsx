import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BadgeCheck,
  Flame,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Settings,
  SquareStack,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';
import { safePush } from '@/src/utils/safeNavigation';

type ProfileTab = 'feed' | 'challenge' | 'badge';

const TABS: {
  id: ProfileTab;
  label: string;
  Icon: LucideIcon;
}[] = [
  { id: 'feed', label: 'Feed', Icon: SquareStack },
  { id: 'challenge', label: 'Challenge', Icon: Zap },
  { id: 'badge', label: 'Badge', Icon: Trophy },
];

/**
 * Profile screen — same layout; colors follow light/dark theme.
 */
export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [tab, setTab] = useState<ProfileTab>('feed');
  const styles = createStyles(colors);
  const { refreshControl } = usePullToRefresh();

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Text style={styles.topTitle}>My profile</Text>
        <View style={styles.topActions}>
          <View style={styles.streakChip}>
            <Flame
              size={16}
              color={colors.primary}
              fill={colors.primary}
              strokeWidth={2}
            />
            <Text style={styles.streakCount}>5</Text>
          </View>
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
          style={styles.nameRow}
        >
          <Text style={styles.name}>Your Name</Text>
          <BadgeCheck
            size={22}
            color={colors.text}
            fill={colors.primary}
            strokeWidth={2}
          />
        </Pressable>
        <Text style={styles.stats}>10.2k followers · 142 following</Text>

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
                <Text
                  style={[styles.tabLabel, active && styles.tabLabelActive]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'feed' ? (
          <View style={styles.postCard}>
            <View style={styles.postHeader}>
              <Image
                source={require('../../../../assets/avatars/dummy-user.jpg')}
                style={styles.postAvatar}
                contentFit="cover"
              />
              <View style={styles.postHeaderCopy}>
                <Text style={styles.postName}>Your Name</Text>
                <Text style={styles.postTime}>3h ago</Text>
              </View>
            </View>

            <Text style={styles.caption}>Beautiful landscape 😍 🌱</Text>

            <Image
              source={require('../../../../assets/images/profile/feed-landscape.jpg')}
              style={styles.postImage}
              contentFit="cover"
            />

            <View style={styles.postFooter}>
              <View style={styles.reactionRow}>
                <View style={styles.reactionChip}>
                  <MessageCircle
                    size={15}
                    color={colors.text}
                    strokeWidth={2.1}
                  />
                  <Text style={styles.reactionText}>12</Text>
                </View>
                <View style={styles.reactionChip}>
                  <Heart size={15} color={colors.text} strokeWidth={2.1} />
                  <Text style={styles.reactionText}>40</Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="More options"
                style={styles.moreBtn}
              >
                <MoreHorizontal
                  size={20}
                  color={colors.text}
                  strokeWidth={2.2}
                />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {tab === 'challenge'
                ? 'No challenges yet'
                : 'No badges earned yet'}
            </Text>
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
    streakChip: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: colors.chip,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    streakCount: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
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
    postCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 14,
    },
    postHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
    },
    postAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
    },
    postHeaderCopy: {
      flex: 1,
    },
    postName: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    postTime: {
      marginTop: 1,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
    },
    caption: {
      fontSize: 15,
      lineHeight: 21,
      fontFamily: 'Inter_400Regular',
      color: colors.text,
      marginBottom: 12,
    },
    postImage: {
      width: '100%',
      height: 190,
      borderRadius: 18,
      backgroundColor: colors.chip,
      marginBottom: 12,
    },
    postFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    reactionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    reactionChip: {
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: colors.chip,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    reactionText: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    moreBtn: {
      width: 34,
      height: 34,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      paddingVertical: 36,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 14,
      lineHeight: 19,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
  });
}
