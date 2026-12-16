import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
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
import { Clock3, Dumbbell, Flame, Home } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const SHEET_HIDE_Y = 720;
const DISMISS_DISTANCE = 140;
const DISMISS_VELOCITY = 950;

const LEVEL_OPTIONS = ['Beginner', 'Intermediate', 'Advanced'] as const;

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Current day workout focus (e.g. Biceps) — already selected upstream. */
  workoutFocus?: string;
  onCreate?: (payload: {
    name: string;
    focus: string;
    location: 'gym' | 'home';
    durationMin: string;
    level: string;
    calories: string;
    notes: string;
  }) => void;
};

/**
 * Create Workout bottom sheet — slides up smoothly with form fields.
 */
export function CreateWorkoutSheet({
  visible,
  onClose,
  workoutFocus = 'Biceps',
  onCreate,
}: Props) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const translateY = useSharedValue(SHEET_HIDE_Y);
  const dragStartY = useSharedValue(0);

  const [name, setName] = useState('');
  const [location, setLocation] = useState<'gym' | 'home'>('gym');
  const [durationMin, setDurationMin] = useState('45');
  const [level, setLevel] = useState<string>('Intermediate');
  const [calories, setCalories] = useState('450');
  const [notes, setNotes] = useState('');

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

  const closeSheet = () => onClose();

  const dismissAnimated = () => {
    'worklet';
    translateY.value = withTiming(SHEET_HIDE_Y, { duration: 220 }, (finished) => {
      if (finished) runOnJS(closeSheet)();
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .failOffsetX([-24, 24])
    .onBegin(() => {
      dragStartY.value = translateY.value;
    })
    .onUpdate((event) => {
      translateY.value = Math.max(0, dragStartY.value + event.translationY);
    })
    .onEnd((event) => {
      const shouldClose =
        translateY.value > DISMISS_DISTANCE ||
        event.velocityY > DISMISS_VELOCITY;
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

  const handleCreate = () => {
    onCreate?.({
      name: name.trim() || `${workoutFocus} Workout`,
      focus: workoutFocus,
      location,
      durationMin,
      level,
      calories,
      notes: notes.trim(),
    });
    translateY.value = withTiming(SHEET_HIDE_Y, { duration: 220 }, (finished) => {
      if (finished) runOnJS(closeSheet)();
    });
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
                  ? 'rgba(0,0,0,0.72)'
                  : 'rgba(0,0,0,0.35)',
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
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.sheet}>
              <View style={styles.handleHit}>
                <View style={styles.handle} />
              </View>

              <Text style={styles.title}>Create Workout</Text>
              <Text style={styles.subtitle}>
                Add an exercise to this {workoutFocus} day with duration and
                intensity.
              </Text>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.form}
              >
                <Text style={styles.label}>Workout name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={`e.g. ${workoutFocus} finisher`}
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.label}>Location</Text>
                <View style={styles.segment}>
                  <Pressable
                    onPress={() => setLocation('gym')}
                    style={[
                      styles.segmentBtn,
                      location === 'gym' && styles.segmentBtnActive,
                    ]}
                  >
                    <Dumbbell
                      size={15}
                      color={
                        location === 'gym'
                          ? colors.primaryForeground
                          : colors.textMuted
                      }
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        location === 'gym' && styles.segmentTextActive,
                      ]}
                    >
                      Gym
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setLocation('home')}
                    style={[
                      styles.segmentBtn,
                      location === 'home' && styles.segmentBtnActive,
                    ]}
                  >
                    <Home
                      size={15}
                      color={
                        location === 'home'
                          ? colors.primaryForeground
                          : colors.textMuted
                      }
                      strokeWidth={2.2}
                    />
                    <Text
                      style={[
                        styles.segmentText,
                        location === 'home' && styles.segmentTextActive,
                      ]}
                    >
                      Home
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.row2}>
                  <View style={styles.half}>
                    <Text style={styles.label}>Duration (min)</Text>
                    <View style={styles.inputIconRow}>
                      <Clock3 size={16} color={colors.textMuted} strokeWidth={2.2} />
                      <TextInput
                        value={durationMin}
                        onChangeText={setDurationMin}
                        keyboardType="number-pad"
                        placeholder="45"
                        placeholderTextColor={colors.textMuted}
                        style={styles.inputFlex}
                      />
                    </View>
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.label}>Calories</Text>
                    <View style={styles.inputIconRow}>
                      <Flame size={16} color="#F5A623" strokeWidth={2.2} />
                      <TextInput
                        value={calories}
                        onChangeText={setCalories}
                        keyboardType="number-pad"
                        placeholder="450"
                        placeholderTextColor={colors.textMuted}
                        style={styles.inputFlex}
                      />
                    </View>
                  </View>
                </View>

                <Text style={styles.label}>Difficulty</Text>
                <View style={styles.chipRow}>
                  {LEVEL_OPTIONS.map((option) => {
                    const active = level === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setLevel(option)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Notes</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Optional coaching notes..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={[styles.input, styles.notesInput]}
                />
              </ScrollView>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save workout"
                onPress={handleCreate}
                style={styles.createBtn}
              >
                <Text style={styles.createBtnText}>Save Workout</Text>
              </Pressable>
            </View>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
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
      width: '100%',
      maxHeight: '92%',
    },
    sheet: {
      backgroundColor: isDark ? colors.card : '#FFFFFF',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 10,
      maxHeight: '100%',
    },
    handleHit: {
      alignItems: 'center',
      paddingVertical: 10,
    },
    handle: {
      width: 42,
      height: 4,
      borderRadius: 999,
      backgroundColor: colors.track,
    },
    title: {
      fontSize: 22,
      lineHeight: 28,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
      marginBottom: 4,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 18,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
      marginBottom: 16,
    },
    form: {
      paddingBottom: 12,
      gap: 4,
    },
    label: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
      marginTop: 10,
      marginBottom: 8,
    },
    input: {
      height: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.chip,
      paddingHorizontal: 14,
      fontSize: 15,
      fontFamily: 'Inter_500Medium',
      color: colors.text,
    },
    notesInput: {
      height: 88,
      paddingTop: 12,
      paddingBottom: 12,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 999,
      backgroundColor: colors.chip,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    chipText: {
      fontSize: 13,
      lineHeight: 16,
      fontFamily: 'Inter_600SemiBold',
      color: colors.textMuted,
    },
    chipTextActive: {
      color: colors.primaryForeground,
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: colors.chip,
      borderRadius: 999,
      padding: 4,
      gap: 4,
    },
    segmentBtn: {
      flex: 1,
      height: 42,
      borderRadius: 999,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    segmentBtnActive: {
      backgroundColor: colors.primary,
    },
    segmentText: {
      fontSize: 14,
      fontFamily: 'Inter_600SemiBold',
      color: colors.textMuted,
    },
    segmentTextActive: {
      color: colors.primaryForeground,
    },
    row2: {
      flexDirection: 'row',
      gap: 12,
    },
    half: {
      flex: 1,
    },
    inputIconRow: {
      height: 48,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.chip,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    inputFlex: {
      flex: 1,
      fontSize: 15,
      fontFamily: 'Inter_500Medium',
      color: colors.text,
      paddingVertical: 0,
    },
    createBtn: {
      marginTop: 8,
      height: 54,
      borderRadius: 999,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    createBtnText: {
      fontSize: 16,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: colors.primaryForeground,
    },
  });
}
