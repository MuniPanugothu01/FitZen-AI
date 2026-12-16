import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, X } from 'lucide-react-native';
import {
  MEAL_TYPES,
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
  formatHour,
  type CustomMealEntry,
  type MealType,
} from '@/src/features/nutrition/data/mealsTimelineSeed';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  visible: boolean;
  dateKey: string;
  dateLabel: string;
  initialHour: number;
  /** When set, the sheet edits this meal instead of creating one. */
  editing?: CustomMealEntry | null;
  onClose: () => void;
  onSave: (entry: CustomMealEntry) => void;
  onDelete?: (id: string) => void;
};

const HOURS = Array.from(
  { length: TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1 },
  (_, i) => TIMELINE_START_HOUR + i,
);

function toNumber(value: string) {
  const n = Number.parseInt(value.replace(/[^0-9]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Bottom sheet to log or edit a custom meal at any hour of the day.
 */
export function AddMealSheet(props: Props) {
  const { visible, editing, initialHour, onClose } = props;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {visible ? (
        <SheetContent key={editing?.id ?? `new-${initialHour}`} {...props} />
      ) : null}
    </Modal>
  );
}

function SheetContent({
  dateKey,
  dateLabel,
  initialHour,
  editing,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const hourListRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [type, setType] = useState<MealType>(editing?.type ?? 'snack');
  const [hour, setHour] = useState(editing?.hour ?? initialHour);
  const [title, setTitle] = useState(editing?.title ?? '');
  const [kcal, setKcal] = useState(editing ? String(editing.kcal) : '');
  const [carbs, setCarbs] = useState(editing ? String(editing.carbs) : '');
  const [protein, setProtein] = useState(
    editing ? String(editing.protein) : '',
  );
  const [fat, setFat] = useState(editing ? String(editing.fat) : '');

  useEffect(() => {
    const index = HOURS.indexOf(editing?.hour ?? initialHour);
    const id = setTimeout(() => {
      hourListRef.current?.scrollTo({
        x: Math.max(0, index * 72 - 120),
        animated: false,
      });
    }, 60);
    return () => clearTimeout(id);
  }, [editing, initialHour]);

  const canSave = title.trim().length > 0 && toNumber(kcal) > 0;

  const placeholder = useMemo(() => {
    switch (type) {
      case 'breakfast':
        return 'e.g. Avocado toast';
      case 'lunch':
        return 'e.g. Chicken rice bowl';
      case 'dinner':
        return 'e.g. Grilled fish & veggies';
      case 'dessert':
        return 'e.g. Dark chocolate';
      default:
        return 'e.g. Apple with peanut butter';
    }
  }, [type]);

  const save = () => {
    if (!canSave) return;
    onSave({
      id: editing?.id ?? `custom-${Date.now()}`,
      dateKey,
      hour,
      type,
      title: title.trim(),
      kcal: toNumber(kcal),
      carbs: toNumber(carbs),
      protein: toNumber(protein),
      fat: toNumber(fat),
    });
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: colors.chip,
      color: colors.text,
    },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={styles.backdrop}
        onPress={onClose}
      />

      <View
        style={[
          styles.sheet,
          {
            backgroundColor: isDark ? colors.surfaceElevated : colors.card,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />

        <View style={styles.headerRow}>
          <View style={styles.flex}>
            <Text style={[styles.title, { color: colors.text }]}>
              {editing ? 'Edit meal' : 'Add a meal'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {dateLabel} · {formatHour(hour)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={10}
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: colors.chip }]}
          >
            <X size={18} color={colors.text} strokeWidth={2.2} />
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.body}
        >
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Meal type
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {MEAL_TYPES.map((option) => {
              const active = option.key === type;
              return (
                <Pressable
                  key={option.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setType(option.key)}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: active ? colors.primary : colors.chip,
                    },
                  ]}
                >
                  <Image
                    source={option.icon}
                    contentFit="contain"
                    style={styles.typeIcon}
                  />
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: active ? colors.primaryForeground : colors.text,
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.label, { color: colors.textMuted }]}>Time</Text>
          <ScrollView
            ref={hourListRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {HOURS.map((h) => {
              const active = h === hour;
              return (
                <Pressable
                  key={h}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setHour(h)}
                  style={[
                    styles.hourChip,
                    {
                      backgroundColor: active ? colors.primary : colors.chip,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      {
                        color: active ? colors.primaryForeground : colors.text,
                      },
                    ]}
                  >
                    {formatHour(h)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.label, { color: colors.textMuted }]}>
            What did you eat?
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            style={inputStyle}
            returnKeyType="next"
            maxLength={60}
          />

          <Text style={[styles.label, { color: colors.textMuted }]}>
            Calories
          </Text>
          <View
            style={[styles.inputWithUnit, { backgroundColor: colors.chip }]}
          >
            <TextInput
              value={kcal}
              onChangeText={setKcal}
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              style={[styles.unitInput, { color: colors.text }]}
              maxLength={4}
            />
            <Text style={[styles.unit, { color: colors.textMuted }]}>kcal</Text>
          </View>

          <Text style={[styles.label, { color: colors.textMuted }]}>
            Macros (optional)
          </Text>
          <View style={styles.macroRow}>
            <MacroInput label="Carbs" value={carbs} onChange={setCarbs} />
            <MacroInput label="Protein" value={protein} onChange={setProtein} />
            <MacroInput label="Fat" value={fat} onChange={setFat} />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {editing && onDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete meal"
              onPress={() => onDelete(editing.id)}
              style={[styles.deleteBtn, { borderColor: colors.border }]}
            >
              <Trash2 size={18} color={colors.danger} strokeWidth={2.2} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={save}
            style={[
              styles.saveBtn,
              {
                backgroundColor: colors.primary,
                opacity: canSave ? 1 : 0.45,
              },
            ]}
          >
            <Text
              style={[styles.saveText, { color: colors.primaryForeground }]}
            >
              {editing ? 'Save changes' : `Add to ${formatHour(hour)}`}
            </Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function MacroInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.macroBox, { backgroundColor: colors.chip }]}>
      <Text style={[styles.macroLabel, { color: colors.textMuted }]}>
        {label}
      </Text>
      <View style={styles.macroInputRow}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
          maxLength={3}
          style={[styles.macroInput, { color: colors.text }]}
        />
        <Text style={[styles.unit, { color: colors.textMuted }]}>g</Text>
      </View>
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
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 6,
  },
  flex: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  label: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chipRow: {
    gap: 8,
    paddingRight: 8,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 19,
  },
  typeIcon: {
    width: 22,
    height: 22,
  },
  hourChip: {
    width: 64,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  input: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  inputWithUnit: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  unitInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  unit: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  macroRow: {
    flexDirection: 'row',
    gap: 10,
  },
  macroBox: {
    flex: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  macroLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
  macroInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  macroInput: {
    flex: 1,
    height: 34,
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  deleteBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
});
