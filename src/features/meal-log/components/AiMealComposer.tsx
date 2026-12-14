import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Plus, Sparkles, X } from 'lucide-react-native';
import type { FoodItem, MealSlot } from '@fitzen/contracts';
import { portionLabel } from '@/src/features/meal-log/utils/mealLogViewModel';
import { describeApiError } from '@/src/lib/api/errors';
import { nutritionApi } from '@/src/lib/api/nutritionApi';
import { useTheme } from '@/src/theme/ThemeContext';

const GREEN = '#8FD14F';
const GREEN_SOFT = '#E7F3D8';

/**
 * Keyboard height while it is open. Android edge-to-edge with a translucent
 * modal does not resize the window, so the sheet is lifted by hand.
 */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

type Props = {
  visible: boolean;
  slot: MealSlot;
  mealTitle: string;
  initialText?: string;
  onClose: () => void;
  onOpen: (food: FoodItem) => void;
  /** Resolves when the server saved the entry. */
  onTrack: (food: FoodItem) => Promise<void>;
};

/**
 * "Add meal" with the AI estimate agent: the user describes what they ate in
 * their own words and gets each food with portion and nutrition to track.
 */
export function AiMealComposer({ visible, slot, mealTitle, initialText, onClose, onOpen, onTrack }: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [items, setItems] = useState<FoodItem[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<Set<number>>(new Set());
  const [trackingIndex, setTrackingIndex] = useState<number | 'all' | null>(null);
  const [openedWith, setOpenedWith] = useState<string | null>(null);

  // Each opening starts fresh, prefilled with the search text when there is one.
  const opening = visible ? (initialText ?? '') : null;
  if (opening !== openedWith) {
    setOpenedWith(opening);
    if (opening != null) {
      setText(opening);
      setItems(null);
      setNote(null);
      setError(null);
      setTracked(new Set());
    }
  }

  const estimate = async () => {
    const value = text.trim();
    if (value.length < 2 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await nutritionApi.estimate(value, slot);
      setItems(res.items);
      setNote(res.note);
      setTracked(new Set());
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const trackOne = async (index: number) => {
    if (!items || tracked.has(index) || trackingIndex != null) return;
    setTrackingIndex(index);
    setError(null);
    try {
      await onTrack(items[index]!);
      setTracked((s) => new Set(s).add(index));
    } catch (err) {
      setError(err instanceof Error ? err.message : describeApiError(err));
    } finally {
      setTrackingIndex(null);
    }
  };

  const trackAll = async () => {
    if (!items || trackingIndex != null) return;
    setTrackingIndex('all');
    setError(null);
    try {
      for (let i = 0; i < items.length; i += 1) {
        if (tracked.has(i)) continue;
        await onTrack(items[i]!);
        setTracked((s) => new Set(s).add(i));
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : describeApiError(err));
    } finally {
      setTrackingIndex(null);
    }
  };

  const keyboardHeight = useKeyboardHeight();
  const total = items?.reduce((sum, f) => sum + f.kcal, 0) ?? 0;
  const allTracked = !!items && tracked.size === items.length;

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              paddingBottom: Math.max(insets.bottom, 14) + 4,
              marginBottom: keyboardHeight,
              maxHeight: keyboardHeight ? '100%' : '88%',
              flexShrink: 1,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <Sparkles size={18} color={GREEN} strokeWidth={2.4} />
              <Text style={[styles.title, { color: colors.text }]}>Add to {mealTitle}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} onPress={onClose}>
              <X size={22} color={colors.text} strokeWidth={2.4} />
            </Pressable>
          </View>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Describe what you ate. The AI splits it into foods and estimates the nutrition.
          </Text>

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="e.g. 2 rotis, a bowl of dal and some curd"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={200}
            style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
            accessibilityLabel="Describe your meal"
          />

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy, disabled: busy || text.trim().length < 2 }}
            disabled={busy || text.trim().length < 2}
            onPress={() => void estimate()}
            style={[styles.primaryBtn, (busy || text.trim().length < 2) && { opacity: 0.6 }]}
          >
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>{items ? 'Estimate again' : 'Estimate with AI'}</Text>}
          </Pressable>

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}

          {items ? (
            <ScrollView style={styles.results} contentContainerStyle={styles.resultsContent} keyboardShouldPersistTaps="handled">
              {items.map((food, index) => {
                const done = tracked.has(index);
                return (
                  <Pressable
                    key={`${index}-${food.name}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${food.name}`}
                    onPress={() => onOpen(food)}
                    style={[styles.row, { backgroundColor: colors.surface }]}
                  >
                    <View style={styles.rowCopy}>
                      <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
                        {food.name}
                      </Text>
                      <Text style={[styles.rowMeta, { color: colors.textMuted }]} numberOfLines={1}>
                        {portionLabel(food)} · C {food.carbsG} · P {food.proteinG} · F {food.fatG} g
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={done ? `${food.name} tracked` : `Track ${food.name}`}
                      disabled={done || trackingIndex != null}
                      onPress={() => void trackOne(index)}
                      style={styles.addBtn}
                    >
                      {trackingIndex === index ? (
                        <ActivityIndicator size="small" color="#5F8F3A" />
                      ) : done ? (
                        <Check size={18} color="#5F8F3A" strokeWidth={2.8} />
                      ) : (
                        <Plus size={18} color="#5F8F3A" strokeWidth={2.6} />
                      )}
                    </Pressable>
                  </Pressable>
                );
              })}
              {note ? <Text style={[styles.note, { color: colors.textMuted }]}>{note}</Text> : null}
            </ScrollView>
          ) : null}

          {items && !allTracked ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: trackingIndex === 'all' }}
              disabled={trackingIndex != null}
              onPress={() => void trackAll()}
              style={[styles.primaryBtn, trackingIndex != null && { opacity: 0.7 }]}
            >
              {trackingIndex === 'all' ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryText}>Track all · {total} kcal</Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 19, lineHeight: 25, fontFamily: 'Inter_700Bold' },
  hint: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter_400Regular' },
  input: {
    minHeight: 84,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: 'Inter_400Regular',
    textAlignVertical: 'top',
  },
  primaryBtn: { minHeight: 50, borderRadius: 999, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 16, lineHeight: 21, fontFamily: 'Inter_700Bold', color: '#FFFFFF' },
  error: { color: '#D64545', fontSize: 13, lineHeight: 18, fontFamily: 'Inter_500Medium', textAlign: 'center' },
  results: { flexGrow: 0, flexShrink: 1, maxHeight: 300 },
  resultsContent: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, gap: 10 },
  rowCopy: { flex: 1, minWidth: 0 },
  rowName: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter_700Bold' },
  rowMeta: { marginTop: 2, fontSize: 12, lineHeight: 16, fontFamily: 'Inter_400Regular' },
  addBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: GREEN_SOFT },
  note: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 4 },
});
