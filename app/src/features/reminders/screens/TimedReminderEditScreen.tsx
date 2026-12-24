import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronLeft } from 'lucide-react-native';
import { ClockTimePickerModal } from '@/src/features/reminders/components/ClockTimePickerModal';
import { TIMED_REMINDER_COPY } from '@/src/features/reminders/data/timedReminderCopy';
import {
  defaultTimedReminder,
  formatReminderTime,
  getTimedReminderConfig,
  setTimedReminderConfig,
  type TimedReminderConfig,
  type TimedReminderKind,
} from '@/src/features/reminders/data/timedReminderPrefs';

type Props = { kind: TimedReminderKind };

/**
 * Shared daily timed-reminder editor (Walk / Workout) — toggle, copy,
 * checkbox + time, SAVE, clock popup. Same layout as the reference.
 */
export function TimedReminderEditScreen({ kind }: Props) {
  const insets = useSafeAreaInsets();
  const copy = TIMED_REMINDER_COPY[kind];
  const [config, setConfig] = useState<TimedReminderConfig>(() => defaultTimedReminder(kind));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void getTimedReminderConfig(kind).then((c) => {
      setConfig(c);
      setReady(true);
    });
  }, [kind]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/reminders-manage');
  };

  const onSave = useCallback(async () => {
    await setTimedReminderConfig(kind, config);
    router.replace('/reminders-success');
  }, [config, kind]);

  const timeLabel = formatReminderTime(config.hour24, config.minute);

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
        <Text style={styles.topTitle}>{copy.title}</Text>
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
        <Text style={styles.heading}>{copy.heading}</Text>
        <Text style={styles.sub}>{copy.sub}</Text>

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: config.dailyRemind }}
          disabled={!config.enabled}
          onPress={() => setConfig((c) => ({ ...c, dailyRemind: !c.dailyRemind }))}
          style={[styles.remindRow, !config.enabled && styles.dimmed]}
        >
          <View style={[styles.checkbox, config.dailyRemind && styles.checkboxOn]}>
            {config.dailyRemind ? <Check size={14} color="#FFFFFF" strokeWidth={3} /> : null}
          </View>
          <Text style={styles.remindLabel}>Remind me every day at</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reminder time ${timeLabel}`}
            disabled={!config.enabled || !config.dailyRemind}
            onPress={() => setPickerOpen(true)}
            hitSlop={6}
          >
            <Text
              style={[
                styles.timeText,
                (!config.enabled || !config.dailyRemind) && styles.timeMuted,
              ]}
            >
              {ready ? timeLabel : '—'}
            </Text>
          </Pressable>
        </Pressable>
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Save ${copy.title}`}
          onPress={() => void onSave()}
          style={styles.saveBtn}
        >
          <Text style={styles.saveText}>SAVE</Text>
        </Pressable>
      </View>

      <ClockTimePickerModal
        visible={pickerOpen}
        hour24={config.hour24}
        minute={config.minute}
        onCancel={() => setPickerOpen(false)}
        onOk={(hour24, minute) => {
          setConfig((c) => ({ ...c, hour24, minute }));
          setPickerOpen(false);
        }}
      />
    </View>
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
  remindRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
  },
  dimmed: {
    opacity: 0.45,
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
  remindLabel: {
    flex: 1,
    color: '#616161',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_500Medium',
  },
  timeText: {
    color: '#212121',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
  timeMuted: {
    color: '#9E9E9E',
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
