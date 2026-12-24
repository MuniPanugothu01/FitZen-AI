import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import {
  REMINDER_CATALOG,
  type ReminderId,
  type ReminderItem,
} from '@/src/features/reminders/data/remindersCatalog';
import {
  getActiveReminderIds,
  setActiveReminderIds,
} from '@/src/features/reminders/data/remindersPrefs';
import {
  formatHealthLogDetail,
  getHealthLogReminderConfig,
} from '@/src/features/reminders/data/healthLogReminderPrefs';
import {
  formatMealReminderDetail,
  getMealReminderConfig,
} from '@/src/features/reminders/data/mealReminderPrefs';
import {
  formatReminderTime,
  getTimedReminderConfig,
} from '@/src/features/reminders/data/timedReminderPrefs';

/**
 * Active vs available reminders list — matches the reference manage UI.
 * SET moves an item into Active; EDIT opens the reminder editor when available.
 */
export function RemindersManageScreen() {
  const insets = useSafeAreaInsets();
  const [activeIds, setActiveIds] = useState<ReminderId[]>([]);
  const [walkDetail, setWalkDetail] = useState('Once at 07:00 PM');
  const [workoutDetail, setWorkoutDetail] = useState('Once at 07:30 PM');
  const [healthLogDetail, setHealthLogDetail] = useState('Every month on 25th');
  const [mealDetail, setMealDetail] = useState('3 Meals, at different times');
  const [ready, setReady] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void Promise.all([
        getActiveReminderIds(),
        getTimedReminderConfig('walk'),
        getTimedReminderConfig('workout'),
        getHealthLogReminderConfig(),
        getMealReminderConfig(),
      ]).then(([ids, walk, workout, healthLog, meal]) => {
        setActiveIds(ids);
        setWalkDetail(`Once at ${formatReminderTime(walk.hour24, walk.minute)}`);
        setWorkoutDetail(`Once at ${formatReminderTime(workout.hour24, workout.minute)}`);
        setHealthLogDetail(formatHealthLogDetail(healthLog));
        setMealDetail(formatMealReminderDetail(meal));
        setReady(true);
      });
    }, []),
  );

  const active = useMemo(() => {
    const byId = new Map(REMINDER_CATALOG.map((item) => [item.id, item]));
    return activeIds
      .map((id) => byId.get(id))
      .filter((item): item is ReminderItem => item != null);
  }, [activeIds]);
  const available = useMemo(
    () => REMINDER_CATALOG.filter((item) => !activeIds.includes(item.id)),
    [activeIds],
  );

  const persist = useCallback(async (next: ReminderId[]) => {
    setActiveIds(next);
    await setActiveReminderIds(next);
  }, []);

  const onSet = useCallback(
    (id: ReminderId) => {
      if (activeIds.includes(id)) return;
      void persist([...activeIds, id]).then(() => {
        router.push('/reminders-timeline');
      });
    },
    [activeIds, persist],
  );

  const onEdit = useCallback((id: ReminderId) => {
    if (id === 'walking') {
      router.push('/reminders-walk');
      return;
    }
    if (id === 'workout') {
      router.push('/reminders-workout');
      return;
    }
    if (id === 'health_log') {
      router.push('/reminders-health-log');
      return;
    }
    if (id === 'meal') {
      router.push('/reminders-meal');
    }
  }, []);

  const detailFor = (id: ReminderId, fallback: string) => {
    if (id === 'walking') return walkDetail;
    if (id === 'workout') return workoutDetail;
    if (id === 'health_log') return healthLogDetail;
    if (id === 'meal') return mealDetail;
    return fallback;
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  };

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
          <ChevronLeft size={26} color="#333333" strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.topTitle}>Reminders</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
      >
        <Text style={styles.sectionTitle}>Active Reminders</Text>
        {ready
          ? active.map((item) => (
              <ReminderRow
                key={item.id}
                item={{ ...item, detail: detailFor(item.id, item.detail) }}
                mode="active"
                onPress={() => onEdit(item.id)}
              />
            ))
          : null}

        <View style={styles.band} />

        <Text style={styles.sectionTitle}>Reminders you can set</Text>
        {ready
          ? available.map((item) => (
              <ReminderRow key={item.id} item={item} mode="inactive" onPress={() => onSet(item.id)} />
            ))
          : null}
      </ScrollView>
    </View>
  );
}

function ReminderRow({
  item,
  mode,
  onPress,
}: {
  item: ReminderItem;
  mode: 'active' | 'inactive';
  onPress: () => void;
}) {
  const inactive = mode === 'inactive';
  const { Icon } = item;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={inactive ? `Set ${item.title}` : `Edit ${item.title}`}
      onPress={onPress}
      style={styles.row}
    >
      <View style={styles.iconWrap}>
        <Icon size={38} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.rowTitle, inactive && styles.rowTitleMuted]}>{item.title}</Text>
        {!inactive ? <Text style={styles.rowDetail}>{item.detail}</Text> : null}
      </View>
      <Text style={[styles.action, inactive ? styles.actionSet : styles.actionEdit]}>
        {inactive ? 'SET' : 'EDIT'}
      </Text>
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
    gap: 4,
    paddingHorizontal: 8,
    minHeight: 48,
    marginBottom: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: '#333333',
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_600SemiBold',
  },
  content: {
    paddingTop: 4,
  },
  sectionTitle: {
    paddingHorizontal: 20,
    marginBottom: 6,
    marginTop: 4,
    color: '#333333',
    fontSize: 17,
    lineHeight: 24,
    fontFamily: 'Inter_700Bold',
  },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 14,
  },
  iconWrap: {
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    color: '#222222',
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
  rowTitleMuted: {
    color: '#9A9A9A',
    fontFamily: 'Inter_500Medium',
  },
  rowDetail: {
    marginTop: 2,
    color: '#8E8E93',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  action: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    fontFamily: 'Inter_700Bold',
  },
  actionEdit: {
    color: '#E53935',
  },
  actionSet: {
    color: '#A0A0A0',
  },
  band: {
    height: 10,
    backgroundColor: '#F0F0F0',
    marginVertical: 14,
  },
});
