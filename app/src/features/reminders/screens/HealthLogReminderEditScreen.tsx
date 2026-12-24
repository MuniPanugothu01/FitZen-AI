import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { WheelPickerModal } from '@/src/features/reminders/components/WheelPickerModal';
import {
  DEFAULT_HEALTH_LOG_REMINDER,
  WEEKDAYS,
  getHealthLogReminderConfig,
  ordinalDay,
  setHealthLogReminderConfig,
  type HealthLogFrequency,
  type HealthLogReminderConfig,
  type Weekday,
} from '@/src/features/reminders/data/healthLogReminderPrefs';

type PickerKind = 'weekday' | 'monthDay' | null;

/**
 * Update Health Log editor — weekly/monthly radios + wheel pickers (reference UI).
 */
export function HealthLogReminderEditScreen() {
  const insets = useSafeAreaInsets();
  const [config, setConfig] = useState<HealthLogReminderConfig>(DEFAULT_HEALTH_LOG_REMINDER);
  const [picker, setPicker] = useState<PickerKind>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void getHealthLogReminderConfig().then((c) => {
      setConfig(c);
      setReady(true);
    });
  }, []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/reminders-manage');
  };

  const onSave = useCallback(async () => {
    await setHealthLogReminderConfig(config);
    router.replace('/reminders-success');
  }, [config]);

  const selectFrequency = (frequency: HealthLogFrequency) => {
    if (!config.enabled) return;
    setConfig((c) => ({ ...c, frequency }));
  };

  const monthOptions = useMemo(
    () => Array.from({ length: 31 }, (_, i) => ordinalDay(i + 1)),
    [],
  );

  const weekdayIndex = WEEKDAYS.indexOf(config.weekday);
  const monthIndex = Math.max(0, config.monthDay - 1);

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
        <Text style={styles.topTitle}>Update Health Log</Text>
        <Switch
          value={config.enabled}
          onValueChange={(enabled) => setConfig((c) => ({ ...c, enabled }))}
          trackColor={{ false: '#E0E0E0', true: '#BDBDBD' }}
          thumbColor={config.enabled ? '#212121' : '#F5F5F5'}
          ios_backgroundColor="#E0E0E0"
          style={styles.toggle}
        />
      </View>

      <View style={styles.body}>
        <Text style={styles.heading}>Get reminded to track your health logs</Text>
        <Text style={styles.sub}>
          Health Log reminders allow you to track your health logs regularly. Keep a watch on your
          goal & celebrate your progress.
        </Text>

        <FrequencyRow
          selected={config.frequency === 'weekly'}
          disabled={!config.enabled}
          label="Remind me every week on"
          value={ready ? config.weekday : '—'}
          onSelect={() => selectFrequency('weekly')}
          onPressValue={() => {
            selectFrequency('weekly');
            setPicker('weekday');
          }}
        />

        <FrequencyRow
          selected={config.frequency === 'monthly'}
          disabled={!config.enabled}
          label="Remind me every month on"
          value={ready ? ordinalDay(config.monthDay) : '—'}
          onSelect={() => selectFrequency('monthly')}
          onPressValue={() => {
            selectFrequency('monthly');
            setPicker('monthDay');
          }}
        />
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save health log reminder"
          onPress={() => void onSave()}
          style={styles.saveBtn}
        >
          <Text style={styles.saveText}>SAVE</Text>
        </Pressable>
      </View>

      <WheelPickerModal
        visible={picker === 'weekday'}
        title="Remind me every"
        options={[...WEEKDAYS]}
        selectedIndex={weekdayIndex >= 0 ? weekdayIndex : 0}
        onCancel={() => setPicker(null)}
        onSave={(i) => {
          setConfig((c) => ({ ...c, weekday: WEEKDAYS[i] as Weekday, frequency: 'weekly' }));
          setPicker(null);
        }}
      />

      <WheelPickerModal
        visible={picker === 'monthDay'}
        title="Remind me every month on"
        options={monthOptions}
        selectedIndex={monthIndex}
        onCancel={() => setPicker(null)}
        onSave={(i) => {
          setConfig((c) => ({ ...c, monthDay: i + 1, frequency: 'monthly' }));
          setPicker(null);
        }}
      />
    </View>
  );
}

function FrequencyRow({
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
      style={[styles.freqRow, disabled && styles.dimmed]}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <Text style={[styles.freqLabel, muted && styles.freqLabelMuted]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value}
        disabled={disabled}
        onPress={onPressValue}
        hitSlop={6}
      >
        <Text style={[styles.freqValue, muted && styles.freqValueMuted]}>{value}</Text>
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
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_600SemiBold',
  },
  toggle: {
    marginRight: 10,
    transform: [{ scaleX: 1.05 }, { scaleY: 1.05 }],
  },
  body: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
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
    marginBottom: 28,
  },
  freqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    marginBottom: 18,
  },
  dimmed: {
    opacity: 0.45,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#BDBDBD',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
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
  freqLabel: {
    flex: 1,
    color: '#424242',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_500Medium',
  },
  freqLabelMuted: {
    color: '#BDBDBD',
  },
  freqValue: {
    color: '#212121',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
  freqValueMuted: {
    color: '#BDBDBD',
    fontFamily: 'Inter_600SemiBold',
  },
  footer: {
    paddingHorizontal: 0,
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
