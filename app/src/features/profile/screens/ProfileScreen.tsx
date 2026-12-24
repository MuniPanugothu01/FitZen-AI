import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BadgeCheck,
  Flame,
  Settings,
  SquareStack,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { FeedComposer } from '@/src/features/profile/components/FeedComposer';
import { GoalsTab } from '@/src/features/profile/components/GoalsTab';
import { PostCard } from '@/src/features/profile/components/PostCard';
import { DEFAULT_AVATAR, useAvatarSource } from '@/src/features/profile/hooks/useAvatarSource';
import { useSocialFeed } from '@/src/features/profile/hooks/useSocialFeed';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';
import { safePush } from '@/src/utils/safeNavigation';

type ProfileTab = 'feed' | 'goals' | 'challenge' | 'badge';

const TABS: {
  id: ProfileTab;
  label: string;
  Icon: LucideIcon;
}[] = [
  { id: 'feed', label: 'Feed', Icon: SquareStack },
  { id: 'goals', label: 'Goals', Icon: Target },
  { id: 'challenge', label: 'Challenge', Icon: Zap },
  { id: 'badge', label: 'Badge', Icon: Trophy },
];

/** 950 -> "950", 10_200 -> "10.2k" */
function compactCount(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, '')}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}

/**
 * Profile screen — same layout; colors follow light/dark theme.
 */
export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [tab, setTab] = useState<ProfileTab>('feed');
  const styles = createStyles(colors);
  const { profile, targets, fromCache, refresh } = useProfile();
  const avatarSource = useAvatarSource();
  const { user } = useAuth();
  const feed = useSocialFeed(true);
  const displayName = profile?.displayName ?? user?.displayName ?? '';
  const { refreshControl } = usePullToRefresh(() => Promise.all([refresh({ force: true }), feed.refresh()]));
  const stats = feed.summary
    ? `${compactCount(feed.summary.followers)} followers · ${compactCount(feed.summary.following)} following`
    : '— followers · — following';

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Text style={styles.topTitle}>My profile</Text>
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open workout habit"
            onPress={() => safePush('/habit-workout')}
            style={styles.streakChip}
          >
            <Flame
              size={16}
              color={colors.primary}
              fill={colors.primary}
              strokeWidth={2}
            />
            <Text style={styles.streakCount}>5</Text>
          </Pressable>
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
            source={avatarSource}
            placeholder={DEFAULT_AVATAR}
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
          <Text style={styles.name}>{displayName}</Text>
          <BadgeCheck
            size={22}
            color={colors.text}
            fill={colors.primary}
            strokeWidth={2}
          />
        </Pressable>
        <Text style={styles.stats}>{stats}</Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabsScroller}
          contentContainerStyle={styles.tabsRow}
        >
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
        </ScrollView>

        {tab === 'feed' ? (
          <View>
            <FeedComposer
              avatar={<Image source={avatarSource} placeholder={DEFAULT_AVATAR} style={styles.postAvatar} contentFit="cover" />}
              onSubmit={feed.createPost}
              colors={colors}
            />
            {feed.loading ? (
              <ActivityIndicator color={colors.text} style={styles.feedSpinner} />
            ) : feed.posts.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{feed.error ?? 'No posts yet. Share your first workout or meal.'}</Text>
                {feed.error ? (
                  <Pressable accessibilityRole="button" onPress={() => void feed.refresh()} style={styles.retryBtn}>
                    <Text style={styles.retryText}>Try again</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              feed.posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  avatarSource={post.mine ? avatarSource : DEFAULT_AVATAR}
                  placeholder={DEFAULT_AVATAR}
                  photoToken={feed.photoToken}
                  onLike={feed.setLike}
                  onDelete={feed.deletePost}
                  onCommentCount={feed.setCommentCount}
                  colors={colors}
                />
              ))
            )}
            {feed.hasMore ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void feed.loadMore()}
                disabled={feed.loadingMore}
                style={styles.retryBtn}
              >
                {feed.loadingMore ? <ActivityIndicator color={colors.text} /> : <Text style={styles.retryText}>Load more</Text>}
              </Pressable>
            ) : null}
          </View>
        ) : tab === 'goals' ? (
          <GoalsTab response={profile && targets ? { profile, targets } : null} fromCache={fromCache} colors={colors} />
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
    tabsScroller: {
      marginHorizontal: -16,
      marginBottom: 18,
      flexGrow: 0,
    },
    tabsRow: {
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 16,
    },
    tabChip: {
      minHeight: 44,
      borderRadius: 999,
      backgroundColor: colors.chip,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 18,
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
    postAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
    },
    feedSpinner: {
      paddingVertical: 28,
    },
    retryBtn: {
      alignSelf: 'center',
      minHeight: 40,
      minWidth: 120,
      paddingHorizontal: 18,
      marginTop: 12,
      borderRadius: 999,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    retryText: {
      fontSize: 14,
      lineHeight: 18,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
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
