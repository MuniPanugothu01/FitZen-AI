import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronLeft } from 'lucide-react-native';
import { ClockTimePickerModal } from '@/src/features/reminders/components/ClockTimePickerModal';
import { WheelPickerModal } from '@/src/features/reminders/components/WheelPickerModal';
import { WEEKDAYS, type Weekday } from '@/src/features/reminders/data/healthLogReminderPrefs';
import {
  DEFAULT_MEAL_REMINDER,
  getMealReminderConfig,
  setMealReminderConfig,
  type MealExtraFrequency,
  type MealReminderConfig,
  type MealSlotId,
} from '@/src/features/reminders/data/mealReminderPrefs';
import { formatReminderTime } from '@/src/features/reminders/data/timedReminderPrefs';

type TimeTarget = MealSlotId | 'daily' | null;

/**
 * Track Meal Reminder — meal checkboxes + times, optional daily/weekly radios.
 * Time taps reuse the shared clock popup.
 */
export function MealReminderEditScreen() {
  const insets = useSafeAreaInsets();
  const [config, setConfig] = useState<MealReminderConfig>(() =>
    structuredClone(DEFAULT_MEAL_REMINDER),
  );
  const [timeTarget, setTimeTarget] = useState<TimeTarget>(null);
  const [weekdayOpen, setWeekdayOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void getMealReminderConfig().then((c) => {
      setConfig(c);
      setReady(true);
    });
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/reminders-manage');
  };

  const onSave = useCallback(async () => {
    await setMealReminderConfig(config);
    router.replace('/reminders-success');
  }, [config]);

  const toggleMeal = (id: MealSlotId) => {
    if (!config.enabled) return;
    setConfig((c) => ({
      ...c,
      meals: c.meals.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)),
    }));
  };

  const setExtra = (extra: MealExtraFrequency) => {
    if (!config.enabled) return;
    setConfig((c) => ({ ...c, extra: c.extra === extra ? 'none' : extra }));
  };

  const pickerHour =
    timeTarget === 'daily'
      ? config.dailyHour24
      : config.meals.find((m) => m.id === timeTarget)?.hour24 ?? 12;
  const pickerMinute =
    timeTarget === 'daily'
      ? config.dailyMinute
      : config.meals.find((m) => m.id === timeTarget)?.minute ?? 0;

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 8) }]}>
      <StatusBar style="dark" />

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          style={styles.backBtn}
          hitSlop={8}
        >
          <ChevronLeft size={26} color="#212121" strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.topTitle}>Track Meal Reminder</Text>
        <Switch
          value={config.enabled}
          onValueChange={(enabled) => setConfig((c) => ({ ...c, enabled }))}
          trackColor={{ false: '#E0E0E0', true: '#BDBDBD' }}
          thumbColor={config.enabled ? '#212121' : '#F5F5F5'}
          ios_backgroundColor="#E0E0E0"
          style={styles.toggle}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 12) + 72 },
        ]}
      >
        <Text style={styles.heading}>Get reminded to track your meals</Text>
        <Text style={styles.sub}>
          Food tracking reminders work best when set for 30 min post meal times. Get into the habit
          of having 5 or more meals daily.
        </Text>

        {config.meals.map((meal) => {
          const on = meal.enabled && config.enabled;
          return (
            <Pressable
              key={meal.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: meal.enabled, disabled: !config.enabled }}
              disabled={!config.enabled}
              onPress={() => toggleMeal(meal.id)}
              style={[styles.mealRow, !config.enabled && styles.dimmed]}
            >
              <View style={[styles.checkbox, on && styles.checkboxOn]}>
                {on ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
              <Text style={[styles.mealLabel, !on && styles.mutedText]}>{meal.label}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${meal.label} time`}
                disabled={!config.enabled}
                onPress={() => setTimeTarget(meal.id)}
                hitSlop={6}
              >
                <Text style={[styles.mealTime, !on && styles.mutedText]}>
                  {ready ? formatReminderTime(meal.hour24, meal.minute) : '—'}
                </Text>
              </Pressable>
            </Pressable>
          );
        })}

        <View style={styles.divider} />

        <ExtraRow
          selected={config.extra === 'daily'}
          disabled={!config.enabled}
          label="Remind me every day at"
          value={ready ? formatReminderTime(config.dailyHour24, config.dailyMinute) : '—'}
          onSelect={() => setExtra('daily')}
          onPressValue={() => {
            setConfig((c) => ({ ...c, extra: 'daily' }));
            setTimeTarget('daily');
          }}
        />

        <ExtraRow
          selected={config.extra === 'weekly'}
          disabled={!config.enabled}
          label="Remind me every week on"
          value={config.weekday}
          onSelect={() => setExtra('weekly')}
          onPressValue={() => {
            setConfig((c) => ({ ...c, extra: 'weekly' }));
            setWeekdayOpen(true);
          }}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save meal reminder"
          onPress={() => void onSave()}
          style={styles.saveBtn}
        >
          <Text style={styles.saveText}>SAVE</Text>
        </Pressable>
      </View>

      <ClockTimePickerModal
        visible={timeTarget != null}
        hour24={pickerHour}
        minute={pickerMinute}
        onCancel={() => setTimeTarget(null)}
        onOk={(hour24, minute) => {
          if (timeTarget === 'daily') {
            setConfig((c) => ({ ...c, dailyHour24: hour24, dailyMinute: minute, extra: 'daily' }));
          } else if (timeTarget) {
            setConfig((c) => ({
              ...c,
              meals: c.meals.map((m) =>
                m.id === timeTarget ? { ...m, hour24, minute, enabled: true } : m,
              ),
            }));
          }
          setTimeTarget(null);
        }}
      />

      <WheelPickerModal
        visible={weekdayOpen}
        title="Remind me every"
        options={[...WEEKDAYS]}
        selectedIndex={Math.max(0, WEEKDAYS.indexOf(config.weekday))}
        onCancel={() => setWeekdayOpen(false)}
        onSave={(i) => {
          setConfig((c) => ({
            ...c,
            weekday: WEEKDAYS[i] as Weekday,
            extra: 'weekly',
          }));
          setWeekdayOpen(false);
        }}
      />
    </View>
  );
}

function ExtraRow({
  selected,
  disabled,
  label,
  value,
  onSelect,
  onPressValue,
}: {
  selected: boolean;
  disabled: boolean;
  label: string;
  value: string;
  onSelect: () => void;
  onPressValue: () => void;
}) {
  const muted = disabled || !selected;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onSelect}
      style={[styles.extraRow, disabled && styles.dimmed]}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <Text style={[styles.extraLabel, muted && styles.mutedText]}>{label}</Text>
      <Pressable disabled={disabled} onPress={onPressValue} hitSlop={6}>
        <Text style={[styles.extraValue, muted && styles.mutedText]}>{value}</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    minHeight: 52,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    marginLeft: 2,
    color: '#212121',
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'Inter_600SemiBold',
  },
  toggle: {
    marginRight: 10,
    transform: [{ scaleX: 1.05 }, { scaleY: 1.05 }],
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  heading: {
    color: '#212121',
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 10,
  },
  sub: {
    color: '#9E9E9E',
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_400Regular',
    marginBottom: 22,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    marginBottom: 6,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 3,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxOn: {
    backgroundColor: '#7CB342',
    borderColor: '#7CB342',
  },
  mealLabel: {
    flex: 1,
    color: '#212121',
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Inter_400Regular',
  },
  mealTime: {
    color: '#212121',
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Inter_500Medium',
  },
  mutedText: {
    color: '#BDBDBD',
  },
  dimmed: {
    opacity: 0.55,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E0E0E0',
    marginVertical: 16,
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    marginBottom: 10,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    borderColor: '#7CB342',
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#7CB342',
  },
  extraLabel: {
    flex: 1,
    color: '#424242',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_500Medium',
  },
  extraValue: {
    color: '#212121',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
  saveBtn: {
    backgroundColor: '#000000',
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 15,
    letterSpacing: 1.2,
    fontFamily: 'Inter_700Bold',
  },
});
