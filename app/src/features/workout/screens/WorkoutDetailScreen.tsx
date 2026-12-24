import { useMemo, useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Dumbbell,
  Flame,
  Home,
  Play,
  Plus,
  Settings,
  Timer,
} from 'lucide-react-native';
import { CreateWorkoutSheet } from '@/src/features/workout/components/CreateWorkoutSheet';
import {
  createCustomVariation,
  findWorkoutPlanItem,
  getWorkoutDetailContent,
  type WorkoutVariation,
} from '@/src/features/workout/data/workoutDetailSeed';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';
import { safePush } from '@/src/utils/safeNavigation';

type LocationTab = 'gym' | 'home';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
/** Reference: hero ~42% of screen, sheet overlaps with large top radius. */
const HERO_HEIGHT = Math.round(SCREEN_HEIGHT * 0.42);
const SHEET_OVERLAP = 36;

/**
 * Workout day detail — hero, stats, Gym/Home toggle, variations, play FAB.
 */
export function WorkoutDetailScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [location, setLocation] = useState<LocationTab>('gym');
  const [createOpen, setCreateOpen] = useState(false);
  const [customVariations, setCustomVariations] = useState<WorkoutVariation[]>(
    [],
  );

  const item = useMemo(
    () => (id ? findWorkoutPlanItem(id) : undefined),
    [id],
  );
  const detail = useMemo(
    () => getWorkoutDetailContent(item?.title ?? 'Biceps'),
    [item?.title],
  );
  const variations = useMemo(
    () => [...detail.variations, ...customVariations],
    [detail.variations, customVariations],
  );

  const dayLabel = item?.dayLabel ?? 'Day 1';
  const title = item?.title ?? 'Biceps';
  const duration = item?.durationMin ?? 45;
  const calories = item?.caloriesKcal ?? 550;
  const typeLabel = item?.recovery ? 'Recovery' : detail.typeLabel;
  const hasDedicatedHero = Boolean(detail.hero);
  const hero =
    detail.hero ??
    (isDark ? item?.images.dark : item?.images.light) ??
    getWorkoutDetailContent('Biceps').hero;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/workout');
  };

  return (
    <View style={styles.root}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Fixed hero behind the sheet — matches reference height ratio */}
      <View
        style={[
          styles.heroWrap,
          {
            height: HERO_HEIGHT,
            backgroundColor:
              !hasDedicatedHero && item?.images.fit === 'contain'
                ? isDark
                  ? '#141414'
                  : '#FFFFFF'
                : undefined,
          },
        ]}
      >
        <Image
          source={hero}
          contentFit={
            hasDedicatedHero ? 'cover' : (item?.images.fit ?? 'cover')
          }
          contentPosition={
            hasDedicatedHero ? 'top' : (item?.images.position ?? 'right center')
          }
          style={styles.heroImage}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          hitSlop={12}
          style={[styles.backBtn, { top: Math.max(insets.top, 10) + 2 }]}
        >
          <ArrowLeft size={24} color="#1A1A1A" strokeWidth={2.4} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: HERO_HEIGHT - SHEET_OVERLAP,
            paddingBottom: Math.max(insets.bottom, 16) + 100,
          },
        ]}
      >
        <View style={styles.sheet}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>
              {dayLabel} - {title}
            </Text>
          </View>

          <View style={styles.descRow}>
            <Text style={styles.description}>{detail.description}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Workout settings"
              hitSlop={8}
              style={styles.settingsBtn}
            >
              <Settings size={18} color="#8E8E93" strokeWidth={2.1} />
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statEmoji}>💪</Text>
              <Text style={styles.statText}>{typeLabel}</Text>
            </View>
            {!item?.recovery ? (
              <>
                <View style={styles.statItem}>
                  <Timer size={16} color="#8E8E93" strokeWidth={2.2} />
                  <Text style={styles.statText}>{duration} min</Text>
                </View>
                <View style={styles.statItem}>
                  <Flame
                    size={16}
                    color="#F5A623"
                    fill="#F5A623"
                    strokeWidth={2}
                  />
                  <Text style={styles.statText}>{calories} kcal</Text>
                </View>
              </>
            ) : null}
          </View>

          {/* Soft gray line under stats: faint at Strength / kcal ends, stronger in middle */}
          <LinearGradient
            colors={[
              'rgba(142,142,147,0.05)',
              'rgba(142,142,147,0.55)',
              'rgba(142,142,147,0.05)',
            ]}
            locations={[0, 0.5, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.statsDivider}
          />

          <View style={styles.segment}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: location === 'gym' }}
              onPress={() => setLocation('gym')}
              style={[
                styles.segmentBtn,
                location === 'gym' && styles.segmentBtnActive,
              ]}
            >
              <Dumbbell
                size={15}
                color={location === 'gym' ? '#1A1A1A' : '#9A9A9A'}
                strokeWidth={2.2}
              />
              <Text
                style={[
                  styles.segmentText,
                  location === 'gym' && styles.segmentTextActive,
                ]}
                numberOfLines={1}
              >
                Gym
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: location === 'home' }}
              onPress={() => setLocation('home')}
              style={[
                styles.segmentBtn,
                location === 'home' && styles.segmentBtnActive,
              ]}
            >
              <Home
                size={15}
                color={location === 'home' ? '#1A1A1A' : '#9A9A9A'}
                strokeWidth={2.2}
              />
              <Text
                style={[
                  styles.segmentText,
                  location === 'home' && styles.segmentTextActive,
                ]}
                numberOfLines={1}
              >
                Home
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create Workout"
              onPress={() => setCreateOpen(true)}
              style={[styles.segmentBtn, styles.segmentBtnCreate]}
            >
              <Plus size={14} color="#9A9A9A" strokeWidth={2.4} />
              <Text
                style={[styles.segmentText, styles.segmentTextCreate]}
                numberOfLines={1}
              >
                Create Workout
              </Text>
            </Pressable>
          </View>

          <View style={styles.variations}>
            {variations.map((variation) => (
              <Pressable
                key={variation.id}
                accessibilityRole="button"
                accessibilityLabel={variation.title}
                onPress={() =>
                  safePush({
                    pathname: '/exercise-session',
                    params: { variationId: variation.id },
                  })
                }
                style={styles.variationCard}
              >
                <View style={styles.variationThumbWrap}>
                  <Image
                    source={variation.image}
                    contentFit="cover"
                    contentPosition="center"
                    style={styles.variationThumb}
                  />
                </View>
                <View style={styles.variationCopy}>
                  <Text style={styles.variationTitle}>{variation.title}</Text>
                  <Text style={styles.variationSets}>
                    💪  {variation.sets} sets
                  </Text>
                </View>
                <View style={styles.levelPill}>
                  <Text style={styles.levelText}>{variation.level}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Start workout"
        style={[
          styles.playFab,
          { bottom: Math.max(insets.bottom, 18) + 8 },
        ]}
      >
        <Play size={26} color="#1A1A1A" fill="#1A1A1A" strokeWidth={2} />
      </Pressable>

      <CreateWorkoutSheet
        visible={createOpen}
        workoutFocus={title}
        onClose={() => setCreateOpen(false)}
        onCreate={(payload) => {
          const created = createCustomVariation(payload);
          setCustomVariations((prev) => [...prev, created]);
        }}
      />
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  const sheetBg = colors.surface;
  const titleColor = colors.text;
  const muted = colors.textMuted;
  const chip = colors.chip;
  const border = colors.border;

  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: sheetBg,
    },
    heroWrap: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 0,
      overflow: 'hidden',
      backgroundColor: '#C8C8C8',
    },
    heroImage: {
      width: '100%',
      height: '100%',
    },
    backBtn: {
      position: 'absolute',
      left: 14,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    scroll: {
      flex: 1,
      zIndex: 1,
    },
    scrollContent: {
      flexGrow: 1,
    },
    sheet: {
      flexGrow: 1,
      backgroundColor: sheetBg,
      borderTopLeftRadius: 40,
      borderTopRightRadius: 40,
      paddingHorizontal: 22,
      paddingTop: 28,
      paddingBottom: 8,
      minHeight: SCREEN_HEIGHT * 0.62,
    },
    titleRow: {
      marginBottom: 10,
    },
    title: {
      fontSize: 26,
      lineHeight: 32,
      fontFamily: 'Inter_700Bold',
      color: titleColor,
    },
    descRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      marginBottom: 18,
    },
    description: {
      flex: 1,
      fontSize: 14,
      lineHeight: 21,
      fontFamily: 'Inter_400Regular',
      color: muted,
    },
    settingsBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: chip,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    statsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 16,
      marginBottom: 14,
    },
    statsDivider: {
      height: 1.5,
      width: '100%',
      borderRadius: 999,
      marginBottom: 18,
    },
    statItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    statEmoji: {
      fontSize: 15,
      lineHeight: 18,
    },
    statText: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_500Medium',
      color: muted,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: chip,
      borderRadius: 999,
      padding: 4,
      marginBottom: 18,
      gap: 4,
    },
    segmentBtn: {
      flex: 1,
      height: 44,
      borderRadius: 999,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      paddingHorizontal: 4,
    },
    segmentBtnActive: {
      backgroundColor: colors.primary,
    },
    segmentText: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_600SemiBold',
      color: muted,
    },
    segmentBtnCreate: {
      gap: 2,
    },
    segmentTextCreate: {
      fontSize: 11,
      lineHeight: 14,
    },
    segmentTextActive: {
      color: colors.primaryForeground,
    },
    variations: {
      gap: 12,
    },
    variationCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: sheetBg,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: border,
      paddingVertical: 10,
      paddingHorizontal: 10,
      gap: 12,
    },
    variationThumbWrap: {
      width: 62,
      height: 62,
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: chip,
    },
    variationThumb: {
      width: '100%',
      height: '100%',
    },
    variationCopy: {
      flex: 1,
      gap: 4,
    },
    variationTitle: {
      fontSize: 16,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: titleColor,
    },
    variationSets: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_500Medium',
      color: muted,
    },
    levelPill: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: chip,
    },
    levelText: {
      fontSize: 12,
      lineHeight: 15,
      fontFamily: 'Inter_500Medium',
      color: muted,
    },
    playFab: {
      position: 'absolute',
      right: 22,
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 3,
      shadowColor: '#000',
      shadowOpacity: 0.18,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
  });
}
