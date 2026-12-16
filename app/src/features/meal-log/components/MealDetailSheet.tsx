import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ImageSource } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ChevronDown, Heart, Sparkles } from 'lucide-react-native';
import type { FoodItem } from '@fitzen/contracts';
import { FoodThumb } from '@/src/features/meal-log/components/FoodThumb';
import { macroPercents, nutrientRows, portionDetail } from '@/src/features/meal-log/utils/mealLogViewModel';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const GREEN = '#8FD14F';
const IMAGE_SIZE = 118;
const SHEET_HIDE_Y = 560;
const DISMISS_DISTANCE = 140;
const DISMISS_VELOCITY = 950;
const SERVING_OPTIONS = [0.5, 1, 1.5, 2, 3];

export type MealSheetItem = {
  food: FoodItem;
  image: ImageSource | null;
  fallback: ImageSource;
  liked: boolean;
};

type Props = {
  item: MealSheetItem | null;
  visible: boolean;
  onClose: () => void;
  /** Resolves once the server has saved the entry; rejects with a user-facing message. */
  onTrack?: (food: FoodItem, servings: number) => Promise<void>;
  onToggleLike?: (item: MealSheetItem) => void;
};

/**
 * Bottom meal detail sheet with Instagram-style drag-down dismiss.
 */
export function MealDetailSheet({ item, visible, onClose, onTrack, onToggleLike }: Props) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const translateY = useSharedValue(SHEET_HIDE_Y);
  const dragStartY = useSharedValue(0);
  const [servings, setServings] = useState(1);
  const [pickingPortion, setPickingPortion] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shownFood, setShownFood] = useState<FoodItem | null>(null);

  // A different food starts from one serving with no leftover error.
  const currentFood = visible ? (item?.food ?? null) : null;
  if (currentFood !== shownFood) {
    setShownFood(currentFood);
    setServings(1);
    setPickingPortion(false);
    setError(null);
  }

  useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, {
        damping: 20,
        stiffness: 210,
        mass: 0.85,
      });
      return;
    }
    translateY.value = SHEET_HIDE_Y;
  }, [visible, translateY]);

  const food = item?.food ?? null;
  const macros = useMemo(() => (food ? macroPercents(food) : null), [food]);
  const rows = useMemo(() => (food ? nutrientRows(food, servings) : []), [food, servings]);

  const closeSheet = () => {
    onClose();
  };

  const dismissAnimated = () => {
    'worklet';
    translateY.value = withTiming(SHEET_HIDE_Y, { duration: 220 }, (finished) => {
      if (finished) {
        runOnJS(closeSheet)();
      }
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .failOffsetX([-24, 24])
    .onBegin(() => {
      dragStartY.value = translateY.value;
    })
    .onUpdate((event) => {
      const next = dragStartY.value + event.translationY;
      translateY.value = Math.max(0, next);
    })
    .onEnd((event) => {
      const shouldClose =
        translateY.value > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY;

      if (shouldClose) {
        dismissAnimated();
        return;
      }

      translateY.value = withSpring(0, {
        damping: 20,
        stiffness: 220,
        mass: 0.8,
      });
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [0, SHEET_HIDE_Y], [1, 0], 'clamp'),
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const track = async () => {
    if (!food || !onTrack || tracking) return;
    setTracking(true);
    setError(null);
    try {
      await onTrack(food, servings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.');
    } finally {
      setTracking(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={closeSheet}
    >
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <View
            style={[
              styles.backdropFrost,
              {
                backgroundColor: isDark
                  ? 'rgba(0, 0, 0, 0.72)'
                  : 'rgba(245, 247, 240, 0.72)',
              },
            ]}
          />
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              translateY.value = withTiming(
                SHEET_HIDE_Y,
                { duration: 220 },
                (finished) => {
                  if (finished) runOnJS(closeSheet)();
                },
              );
            }}
          />
        </Animated.View>

        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              styles.sheetWrap,
              sheetStyle,
              { paddingBottom: Math.max(insets.bottom, 14) },
            ]}
          >
            {item && food && macros ? (
              <View style={[styles.sheet, { backgroundColor: colors.card }]}>
                <View style={styles.imageAnchor}>
                  <View
                    style={[
                      styles.imageRing,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <FoodThumb source={item.image} fallback={item.fallback} style={styles.image} />
                  </View>
                </View>

                {onToggleLike ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.liked ? `Unlike ${food.name}` : `Like ${food.name}`}
                    accessibilityState={{ selected: item.liked }}
                    hitSlop={10}
                    onPress={() => onToggleLike(item)}
                    style={[styles.likeBtn, { backgroundColor: colors.surface }]}
                  >
                    <Heart
                      size={20}
                      color={item.liked ? GREEN : colors.iconMuted}
                      fill={item.liked ? GREEN : 'transparent'}
                      strokeWidth={2.2}
                    />
                  </Pressable>
                ) : null}

                <View style={styles.handleHit}>
                  <View
                    style={[styles.handle, { backgroundColor: colors.track }]}
                  />
                </View>

                <Text style={[styles.title, { color: colors.text }]}>
                  {food.name}
                </Text>
                {food.brand || food.source === 'ai' || food.source === 'plan' ? (
                  <View style={styles.sourceRow}>
                    {food.source !== 'off' ? <Sparkles size={13} color={colors.textMuted} strokeWidth={2.2} /> : null}
                    <Text style={[styles.sourceText, { color: colors.textMuted }]} numberOfLines={1}>
                      {food.brand ?? (food.source === 'plan' ? 'From your AI meal plan · estimated' : 'AI estimate')}
                    </Text>
                  </View>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Select portion"
                  accessibilityState={{ expanded: pickingPortion }}
                  onPress={() => setPickingPortion((v) => !v)}
                  style={[
                    styles.portionBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                    pickingPortion && styles.portionBtnOpen,
                  ]}
                >
                  <Text
                    style={[styles.portionText, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {portionDetail(food, servings)}
                  </Text>
                  <ChevronDown
                    size={18}
                    color={colors.textMuted}
                    strokeWidth={2.4}
                  />
                </Pressable>
                {pickingPortion ? (
                  <View style={styles.servingRow}>
                    {SERVING_OPTIONS.map((option) => {
                      const active = option === servings;
                      return (
                        <Pressable
                          key={option}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          accessibilityLabel={`${option} servings`}
                          onPress={() => {
                            setServings(option);
                            setPickingPortion(false);
                          }}
                          style={[
                            styles.servingChip,
                            { borderColor: colors.border, backgroundColor: colors.surface },
                            active && styles.servingChipActive,
                          ]}
                        >
                          <Text style={[styles.servingText, { color: active ? '#FFFFFF' : colors.text }]}>
                            {option}×
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <ScrollView style={styles.details} showsVerticalScrollIndicator={false} bounces={false}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Nutrition information
                  </Text>

                  <View style={styles.macroRow}>
                    <MacroColumn label="Carbs" percent={macros.carbs} colors={colors} />
                    <MacroColumn label="Protein" percent={macros.protein} colors={colors} />
                    <MacroColumn label="Fat" percent={macros.fat} colors={colors} />
                  </View>

                  <View style={styles.nutrientList}>
                    {rows.map((row, index) => (
                      <View
                        key={row.label}
                        style={[
                          styles.nutrientRow,
                          { borderBottomColor: colors.border },
                          index === rows.length - 1 &&
                            styles.nutrientRowLast,
                        ]}
                      >
                        <Text
                          style={[
                            styles.nutrientLabel,
                            { color: colors.text },
                            row.bold && styles.nutrientBold,
                          ]}
                        >
                          {row.label}
                        </Text>
                        <Text
                          style={[
                            styles.nutrientValue,
                            { color: colors.text },
                            row.bold && styles.nutrientBold,
                          ]}
                        >
                          {row.value}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {food.ingredients.length > 0 ? (
                    <View style={styles.recipeBlock}>
                      <Text style={[styles.recipeTitle, { color: colors.text }]}>Ingredients</Text>
                      {food.ingredients.map((line) => (
                        <Text key={line} style={[styles.recipeLine, { color: colors.text }]}>
                          • {line}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {food.steps.length > 0 ? (
                    <View style={styles.recipeBlock}>
                      <Text style={[styles.recipeTitle, { color: colors.text }]}>Steps</Text>
                      {food.steps.map((step, i) => (
                        <Text key={`${i}-${step}`} style={[styles.recipeLine, { color: colors.text }]}>
                          {i + 1}. {step}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                  {food.source === 'ai' || food.source === 'plan' ? (
                    <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
                      Nutrition is estimated. Adjust the portion if yours was different.
                    </Text>
                  ) : null}
                </ScrollView>

                {error ? (
                  <Text accessibilityRole="alert" style={styles.errorText}>
                    {error}
                  </Text>
                ) : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Track ${food.name}`}
                  accessibilityState={{ busy: tracking, disabled: tracking }}
                  disabled={tracking}
                  onPress={() => void track()}
                  style={[styles.trackBtn, tracking && { opacity: 0.8 }]}
                >
                  {tracking ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.trackText}>Track</Text>
                  )}
                </Pressable>
              </View>
            ) : null}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

function MacroColumn({
  label,
  percent,
  colors,
}: {
  label: string;
  percent: number;
  colors: ThemeColors;
}) {
  return (
    <View style={styles.macroCol}>
      <Text style={[styles.macroLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
      <View style={[styles.macroTrack, { backgroundColor: colors.track }]}>
        <View
          style={[
            styles.macroFill,
            { width: `${Math.max(2, Math.min(100, percent))}%` },
          ]}
        />
      </View>
      <Text style={[styles.macroPercent, { color: colors.text }]}>
        {percent}%
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  backdropFrost: {
    ...StyleSheet.absoluteFill,
  },
  sheetWrap: {
    paddingHorizontal: 0,
  },
  sheet: {
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 22,
    paddingTop: IMAGE_SIZE / 2 + 14,
    paddingBottom: 18,
    minHeight: 460,
    maxHeight: 720,
  },
  handleHit: {
    alignItems: 'center',
    marginTop: -(IMAGE_SIZE / 2) + 12,
    marginBottom: IMAGE_SIZE / 2 - 4,
    paddingVertical: 8,
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 999,
  },
  imageAnchor: {
    position: 'absolute',
    top: -(IMAGE_SIZE / 2),
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 2,
  },
  imageRing: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    borderRadius: IMAGE_SIZE / 2,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  likeBtn: {
    position: 'absolute',
    top: 16,
    right: 18,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  title: {
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
    marginBottom: 16,
  },
  sourceRow: {
    marginTop: -10,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  sourceText: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
  },
  portionBtn: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 22,
  },
  portionBtnOpen: {
    marginBottom: 10,
  },
  portionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Inter_500Medium',
  },
  servingRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  servingChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  servingChipActive: {
    backgroundColor: GREEN,
    borderColor: GREEN,
  },
  servingText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  details: {
    flexGrow: 0,
    maxHeight: 330,
  },
  sectionTitle: {
    textAlign: 'center',
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 16,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 18,
    marginBottom: 18,
  },
  macroCol: {
    flex: 1,
  },
  macroLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  macroTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 8,
  },
  macroFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: GREEN,
  },
  macroPercent: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
  },
  nutrientList: {
    marginBottom: 18,
  },
  nutrientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  nutrientRowLast: {
    borderBottomWidth: 0,
  },
  nutrientLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  nutrientValue: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  nutrientBold: {
    fontFamily: 'Inter_700Bold',
  },
  recipeBlock: {
    marginBottom: 16,
    gap: 6,
  },
  recipeTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 2,
  },
  recipeLine: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  disclaimer: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 12,
  },
  errorText: {
    color: '#D64545',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
    textAlign: 'center',
    marginBottom: 10,
  },
  trackBtn: {
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackText: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
});
