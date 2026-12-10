import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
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
import { ChevronDown } from 'lucide-react-native';
import type { MealLogFoodItem } from '@/src/features/meal-log/data/mealLogSeed';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const GREEN = '#8FD14F';
const IMAGE_SIZE = 118;
const SHEET_HIDE_Y = 560;
const DISMISS_DISTANCE = 140;
const DISMISS_VELOCITY = 950;

type Props = {
  item: MealLogFoodItem | null;
  visible: boolean;
  onClose: () => void;
  onTrack?: (item: MealLogFoodItem) => void;
};

/**
 * Bottom meal detail sheet with Instagram-style drag-down dismiss.
 */
export function MealDetailSheet({ item, visible, onClose, onTrack }: Props) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const translateY = useSharedValue(SHEET_HIDE_Y);
  const dragStartY = useSharedValue(0);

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
            {item ? (
              <View style={[styles.sheet, { backgroundColor: colors.card }]}>
                <View style={styles.imageAnchor}>
                  <View
                    style={[
                      styles.imageRing,
                      { backgroundColor: colors.surface },
                    ]}
                  >
                    <Image
                      source={item.image}
                      style={styles.image}
                      contentFit="cover"
                    />
                  </View>
                </View>

                <View style={styles.handleHit}>
                  <View
                    style={[styles.handle, { backgroundColor: colors.track }]}
                  />
                </View>

                <Text style={[styles.title, { color: colors.text }]}>
                  {item.name}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Select portion"
                  style={[
                    styles.portionBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.portionText, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {item.portionDetail}
                  </Text>
                  <ChevronDown
                    size={18}
                    color={colors.textMuted}
                    strokeWidth={2.4}
                  />
                </Pressable>

                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Nutrition information
                </Text>

                <View style={styles.macroRow}>
                  <MacroColumn
                    label="Carbs"
                    percent={item.macros.carbs}
                    colors={colors}
                  />
                  <MacroColumn
                    label="Protein"
                    percent={item.macros.protein}
                    colors={colors}
                  />
                  <MacroColumn
                    label="Fat"
                    percent={item.macros.fat}
                    colors={colors}
                  />
                </View>

                <View style={styles.nutrientList}>
                  {item.nutrients.map((row, index) => (
                    <View
                      key={row.label}
                      style={[
                        styles.nutrientRow,
                        { borderBottomColor: colors.border },
                        index === item.nutrients.length - 1 &&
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

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Track ${item.name}`}
                  onPress={() => onTrack?.(item)}
                  style={styles.trackBtn}
                >
                  <Text style={styles.trackText}>Track</Text>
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
  title: {
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
    marginBottom: 16,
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
  portionText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Inter_500Medium',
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
