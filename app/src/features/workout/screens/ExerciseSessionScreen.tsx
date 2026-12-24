import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Clock3, X } from 'lucide-react-native';
import { ActiveExerciseView } from '@/src/features/workout/components/ActiveExerciseView';
import {
  findWorkoutVariation,
  formatRestLabel,
} from '@/src/features/workout/data/workoutDetailSeed';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

/**
 * Exercise session — timer, info card, Rest toggle, set list, Start Exercise.
 */
export function ExerciseSessionScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const { variationId } = useLocalSearchParams<{ variationId?: string }>();
  const [restEnabled, setRestEnabled] = useState(true);
  const [removedSets, setRemovedSets] = useState<number[]>([]);
  const [started, setStarted] = useState(false);

  const variation = useMemo(
    () =>
      (variationId ? findWorkoutVariation(variationId) : undefined) ??
      findWorkoutVariation('hammer-curls'),
    [variationId],
  );

  const setsCount = variation?.sets ?? 3;
  const reps = variation?.reps ?? 15;
  const weightKg = variation?.weightKg ?? 10;
  const restLabel = formatRestLabel(variation?.restSec ?? 60);
  const setNumbers = useMemo(
    () =>
      Array.from({ length: setsCount }, (_, i) => i + 1).filter(
        (n) => !removedSets.includes(n),
      ),
    [setsCount, removedSets],
  );

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/workout');
  };

  if (started && variation) {
    return (
      <ActiveExerciseView
        variation={variation}
        onBack={() => setStarted(false)}
        onDiscard={goBack}
      />
    );
  }

  const removeSet = (n: number) => {
    setRemovedSets((prev) => (prev.includes(n) ? prev : [...prev, n]));
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 8) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          hitSlop={10}
          style={styles.backBtn}
        >
          <ArrowLeft size={22} color={colors.text} strokeWidth={2.4} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {variation?.title ?? 'Hammer curls'}
        </Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 100 },
        ]}
      >
        <Text style={styles.timer}>00:00</Text>

        <View style={styles.infoCard}>
          <Image
            source={variation?.image}
            contentFit="cover"
            contentPosition="center"
            style={styles.infoThumb}
          />
          <View style={styles.infoCols}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Level</Text>
              <Text style={styles.infoValue}>{variation?.level ?? 'Intermediate'}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>Calories</Text>
              <Text style={styles.infoValue}>
                {variation?.caloriesKcal ?? 450} kcal
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.setsHeader}>
          <Text style={styles.setsTitle}>{setNumbers.length} Sets</Text>
          <View style={styles.restToggle}>
            <Text style={styles.restLabel}>Rest</Text>
            <Switch
              value={restEnabled}
              onValueChange={setRestEnabled}
              trackColor={{ false: colors.track, true: colors.primary }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={colors.track}
            />
          </View>
        </View>

        <View style={styles.setsList}>
          {setNumbers.map((setNum, index) => {
            const tone = setTone(index, setNumbers.length, isDark);
            const isLast = index === setNumbers.length - 1;
            return (
              <View key={setNum} style={styles.setBlock}>
                <View style={styles.timelineCol}>
                  <View
                    style={[styles.setBadge, { backgroundColor: tone.badge }]}
                  >
                    <Text
                      style={[styles.setBadgeText, { color: tone.badgeText }]}
                    >
                      {setNum}
                    </Text>
                  </View>

                  {/* Line runs through and touches the clock icon (1→2→3) */}
                  {!isLast ? (
                    <View style={styles.timelineGap}>
                      <View style={styles.timelineLineTrack}>
                        <View style={styles.timelineLine} />
                        {restEnabled ? (
                          <View style={styles.restIconWrap}>
                            <Clock3
                              size={12}
                              color="#8E8E93"
                              strokeWidth={2.3}
                            />
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ) : null}
                </View>

                <View style={styles.setBlockBody}>
                  <View style={styles.setRow}>
                    <Text style={styles.setMeta}>
                      <Text
                        style={[styles.setMetaStrong, { color: tone.strong }]}
                      >
                        {reps}
                      </Text>
                      <Text
                        style={[styles.setMetaMuted, { color: tone.muted }]}
                      >
                        {' '}
                        Reps /{' '}
                      </Text>
                      <Text
                        style={[styles.setMetaStrong, { color: tone.strong }]}
                      >
                        {weightKg}
                      </Text>
                      <Text
                        style={[styles.setMetaMuted, { color: tone.muted }]}
                      >
                        {' '}
                        Kg
                      </Text>
                    </Text>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove set ${setNum}`}
                      onPress={() => removeSet(setNum)}
                      hitSlop={8}
                      style={styles.removeBtn}
                    >
                      <X size={14} color="#9A9A9A" strokeWidth={2.6} />
                    </Pressable>
                  </View>

                  {!isLast ? (
                    <View style={styles.restLabelArea}>
                      {restEnabled ? (
                        <Text style={styles.restText}>{restLabel}</Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 18) },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start Exercise"
          onPress={() => setStarted(true)}
          style={styles.startBtn}
        >
          <Text style={styles.startLabel}>Start Exercise</Text>
        </Pressable>
      </View>
    </View>
  );
}

function setTone(index: number, total: number, isDark: boolean) {
  if (index === 0) {
    return {
      badge: isDark ? '#3A3A3C' : '#4A4A4A',
      badgeText: '#FFFFFF',
      strong: isDark ? '#FFFFFF' : '#2F2F2F',
      muted: '#8E8E93',
    };
  }
  if (index === 1 || (total > 2 && index === Math.floor(total / 2))) {
    return {
      badge: isDark ? '#5A5A5C' : '#8A8A8A',
      badgeText: '#FFFFFF',
      strong: isDark ? 'rgba(255,255,255,0.72)' : '#7A7A7A',
      muted: '#A8A8AD',
    };
  }
  return {
    badge: isDark ? '#2C2C2E' : '#D6D6D6',
    badgeText: isDark ? '#FFFFFF' : '#6A6A6A',
    strong: isDark ? 'rgba(255,255,255,0.55)' : '#9A9A9A',
    muted: '#B0B0B5',
  };
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background === '#F5F5F5' ? '#FFFFFF' : colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      marginBottom: 8,
    },
    backBtn: {
      width: 42,
      height: 42,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 20,
      lineHeight: 26,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    topSpacer: {
      width: 42,
    },
    content: {
      paddingHorizontal: 22,
    },
    timer: {
      marginTop: 10,
      marginBottom: 22,
      textAlign: 'center',
      fontSize: 56,
      lineHeight: 64,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
      letterSpacing: 1,
    },
    infoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: isDark ? 'rgba(226,241,99,0.10)' : '#F3F7E3',
      borderRadius: 22,
      paddingVertical: 14,
      paddingHorizontal: 14,
      marginBottom: 28,
    },
    infoThumb: {
      width: 72,
      height: 72,
      borderRadius: 16,
      backgroundColor: colors.chip,
    },
    infoCols: {
      flex: 1,
      flexDirection: 'row',
      gap: 24,
    },
    infoCol: {
      gap: 4,
    },
    infoLabel: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
    },
    infoValue: {
      fontSize: 16,
      lineHeight: 21,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    setsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    setsTitle: {
      fontSize: 20,
      lineHeight: 26,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    restToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    restLabel: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
    setsList: {
      paddingLeft: 2,
    },
    setBlock: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: 14,
    },
    timelineCol: {
      width: 36,
      alignItems: 'center',
    },
    timelineGap: {
      flex: 1,
      alignItems: 'center',
      minHeight: 88,
      width: 36,
      paddingVertical: 6,
    },
    timelineLineTrack: {
      flex: 1,
      width: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    timelineLine: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 2,
      backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : '#E0E0E0',
      borderRadius: 1,
    },
    restIconWrap: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: isDark ? colors.background : '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
      // Let the rail visually meet the icon edges
      marginVertical: -1,
    },
    setBlockBody: {
      flex: 1,
      paddingBottom: 2,
    },
    setRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 34,
      gap: 12,
    },
    setBadge: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1,
    },
    setBadgeText: {
      fontSize: 15,
      lineHeight: 18,
      fontFamily: 'Inter_700Bold',
    },
    setMeta: {
      flex: 1,
      fontSize: 16,
      lineHeight: 22,
    },
    setMetaStrong: {
      fontFamily: 'Inter_700Bold',
      fontSize: 16,
    },
    setMetaMuted: {
      fontFamily: 'Inter_500Medium',
      fontSize: 15,
    },
    removeBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#EEEEEE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    restLabelArea: {
      flex: 1,
      justifyContent: 'center',
      minHeight: 88,
      paddingLeft: 2,
    },
    restText: {
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0.6,
      fontFamily: 'Inter_600SemiBold',
      color: '#A0A0A0',
      textTransform: 'uppercase',
    },
    footer: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 22,
      paddingTop: 12,
      backgroundColor: colors.background === '#F5F5F5' ? '#FFFFFF' : colors.background,
    },
    startBtn: {
      height: 56,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    startLabel: {
      fontSize: 17,
      lineHeight: 22,
      fontFamily: 'Inter_700Bold',
      color: colors.primaryForeground,
    },
  });
}
