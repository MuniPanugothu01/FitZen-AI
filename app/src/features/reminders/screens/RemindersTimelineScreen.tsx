import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/src/constants/colors';
import {
  AlarmTitleIcon,
  BellCircleIcon,
  CheckCircleIcon,
  ClockTinyIcon,
  ExpandArrowsIcon,
  HourglassTinyIcon,
  LeafCorner,
  MoonIcon,
  PlusIcon,
  RepeatTinyIcon,
  StudyBookIcon,
  SunIcon,
  TimelineDot,
  WorkoutGlyphIcon,
} from '@/src/features/reminders/components/TimelineIcons';

const DAYS: { dow: string; num: string; active?: boolean }[] = [
  { dow: 'Fri', num: '28' },
  { dow: 'Sat', num: '29' },
  { dow: 'Sun', num: '30' },
  { dow: 'Mon', num: '31', active: true },
  { dow: 'Tue', num: '1' },
  { dow: 'Wed', num: '2' },
  { dow: 'Thu', num: '3' },
];

/**
 * Daily reminders timeline — static layout matching the reference.
 * Shown after SET / EDIT. Active day uses FitZen primary lime.
 */
export function RemindersTimelineScreen() {
  const insets = useSafeAreaInsets();
  const [openNight, setOpenNight] = useState(false);
  const [openDay, setOpenDay] = useState(false);
  const [openEve, setOpenEve] = useState(false);

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Reminders</Text>
          <AlarmTitleIcon />
        </View>
        <Text style={styles.sub}>Your daily growth schedule, perfectly timed.</Text>
      </View>

      <View style={styles.weekBlock}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.daysScroll}
          contentContainerStyle={styles.days}
        >
          {DAYS.map((d) => (
            <View key={d.num + d.dow} style={[styles.dayChip, d.active && styles.dayChipOn]}>
              <Text style={[styles.dayDow, d.active && styles.dayOnText]}>{d.dow}</Text>
              <Text style={[styles.dayNum, d.active && styles.dayOnText]}>{d.num}</Text>
            </View>
          ))}
        </ScrollView>
        <Text style={styles.dateLine}>Monday, August 31</Text>
      </View>

      <ScrollView
        style={styles.timeline}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 72 }}
      >
        <HiddenBlock
          start="12:00 AM"
          end="01:59 AM"
          night
          label="2 empty hours hidden"
          open={openNight}
          onExpand={() => setOpenNight((v) => !v)}
        />

        <EventRow
          timeTop="02:55"
          timeBot="AM"
          title="Study"
          icon={<StudyBookIcon />}
          done
          metaTime="02:55 AM"
        />

        <View style={styles.nowRow}>
          <View style={styles.nowTimeCol}>
            <View style={styles.nowPill}>
              <Text style={styles.nowPillText} numberOfLines={1}>
                NOW · 02:56
              </Text>
              <Text style={styles.nowPillText}>AM</Text>
            </View>
          </View>
          <View style={styles.rail}>
            <View style={styles.railLine} />
            <View style={styles.nowDot} />
          </View>
          <View style={styles.nowDash} />
        </View>

        <HiddenBlock
          start="03:00 AM"
          end="04:59 PM"
          label="14 empty hours hidden"
          open={openDay}
          onExpand={() => setOpenDay((v) => !v)}
        />

        <EventRow
          timeTop="05:30"
          timeBot="PM"
          title="Workout"
          icon={<WorkoutGlyphIcon />}
          workout
          metaTime="05:30 PM"
          until="14h 33m"
          activeDot
        />

        <HiddenBlock
          start="06:00 PM"
          end="11:59 PM"
          night
          label="6 empty hours hidden"
          open={openEve}
          onExpand={() => setOpenEve((v) => !v)}
        />
      </ScrollView>

      <View pointerEvents="none" style={styles.leafL}>
        <LeafCorner />
      </View>
      <View pointerEvents="none" style={styles.leafR}>
        <LeafCorner flip />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add reminder"
        onPress={() => router.push('/reminders-manage')}
        style={[styles.fab, { bottom: Math.max(insets.bottom, 16) + 8 }]}
      >
        <PlusIcon />
      </Pressable>
    </View>
  );
}

function HiddenBlock({
  start,
  end,
  label,
  night,
  open,
  onExpand,
}: {
  start: string;
  end: string;
  label: string;
  night?: boolean;
  open: boolean;
  onExpand: () => void;
}) {
  return (
    <View style={styles.block}>
      <View style={[styles.timeCol, styles.timeColCenter]}>
        <Text style={styles.timeMain}>{start}</Text>
        <Text style={styles.timeTo}>to</Text>
        <Text style={styles.timeMain}>{end}</Text>
      </View>
      <View style={styles.rail}>
        <View style={styles.railLine} />
        <View style={styles.railIcon}>{night ? <MoonIcon /> : <SunIcon />}</View>
      </View>
      <Pressable onPress={onExpand} style={styles.hiddenCard}>
        <ExpandArrowsIcon />
        <Text style={styles.hiddenText}>{open ? 'Hours expanded' : label}</Text>
        <Text style={styles.expand}>{open ? 'Collapse' : 'Expand'}</Text>
      </Pressable>
    </View>
  );
}

function EventRow({
  timeTop,
  timeBot,
  title,
  icon,
  done,
  workout,
  metaTime,
  until,
  activeDot,
}: {
  timeTop: string;
  timeBot: string;
  title: string;
  icon: ReactNode;
  done?: boolean;
  workout?: boolean;
  metaTime: string;
  until?: string;
  activeDot?: boolean;
}) {
  return (
    <View style={[styles.block, styles.eventBlock]}>
      <View style={[styles.timeCol, styles.timeColCenter]}>
        <Text style={styles.timeEvent}>{timeTop}</Text>
        <Text style={styles.timeSub}>{timeBot}</Text>
      </View>
      <View style={styles.rail}>
        <View style={styles.railLine} />
        <View style={styles.railIcon}>
          <TimelineDot active={!!activeDot} />
        </View>
      </View>
      <View style={[styles.eventCard, workout && styles.eventCardWorkout]}>
        <View style={styles.eventTop}>
          {icon}
          <Text style={styles.eventTitle}>{title}</Text>
          <View style={styles.eventRight}>
            {done ? <CheckCircleIcon /> : <BellCircleIcon />}
          </View>
        </View>
        <View style={styles.metaRow}>
          <ClockTinyIcon />
          <Text style={styles.metaText}>{metaTime}</Text>
          <RepeatTinyIcon />
          <Text style={styles.metaText}>At set time</Text>
          {until ? (
            <>
              <HourglassTinyIcon />
              <Text style={styles.metaText}>{until}</Text>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { paddingHorizontal: 20, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: {
    color: '#1B1B1B',
    fontSize: 28,
    lineHeight: 34,
    fontFamily: 'Inter_700Bold',
  },
  sub: {
    marginTop: 4,
    color: '#9A9A9A',
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  weekBlock: { paddingBottom: 4 },
  timeline: { flex: 1 },
  daysScroll: { flexGrow: 0 },
  days: { paddingHorizontal: 16, gap: 8, paddingTop: 10, paddingBottom: 2 },
  dayChip: {
    width: 46,
    height: 58,
    borderRadius: 12,
    backgroundColor: '#F1F6EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipOn: {
    backgroundColor: colors.primary,
    height: 64,
  },
  dayDow: { color: '#8A8A8A', fontSize: 11, fontFamily: 'Inter_500Medium' },
  dayNum: { marginTop: 2, color: '#333333', fontSize: 16, fontFamily: 'Inter_700Bold' },
  dayOnText: { color: colors.primaryForeground },
  dateLine: {
    paddingHorizontal: 20,
    marginTop: 12,
    marginBottom: 10,
    color: '#1B1B1B',
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
  },
  block: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    minHeight: 72,
    alignItems: 'center',
  },
  eventBlock: { minHeight: 86 },
  timeCol: { width: 82 },
  timeColCenter: { justifyContent: 'center' },
  timeMain: { color: '#B0B0B0', fontSize: 11, lineHeight: 14, fontFamily: 'Inter_500Medium' },
  timeTo: {
    color: '#C4C4C4',
    fontSize: 10,
    lineHeight: 13,
    fontFamily: 'Inter_400Regular',
    marginVertical: 1,
  },
  timeEvent: { color: '#1B1B1B', fontSize: 16, lineHeight: 20, fontFamily: 'Inter_700Bold' },
  timeSub: {
    color: '#B0B0B0',
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
    marginTop: 1,
  },
  rail: { width: 28, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  railIcon: {
    backgroundColor: '#FFFFFF',
    zIndex: 1,
    borderRadius: 12,
  },
  railLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#E6E6E6',
  },
  hiddenCard: {
    flex: 1,
    marginVertical: 8,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#F4F6F8',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hiddenText: { flex: 1, color: '#7A7A7A', fontSize: 13, fontFamily: 'Inter_500Medium' },
  expand: { color: '#6FA83A', fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  eventCard: {
    flex: 1,
    marginVertical: 8,
    borderRadius: 14,
    backgroundColor: '#F7F8F6',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  eventCardWorkout: {
    backgroundColor: '#FDECEC',
  },
  eventTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  eventTitle: { flex: 1, color: '#1B1B1B', fontSize: 16, fontFamily: 'Inter_700Bold' },
  eventRight: { marginLeft: 'auto' },
  metaRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
    gap: 4,
  },
  metaText: { color: '#8A8A8A', fontSize: 11, fontFamily: 'Inter_400Regular' },
  nowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    minHeight: 40,
  },
  nowTimeCol: { width: 82, justifyContent: 'center' },
  nowPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brand,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
    minWidth: 78,
  },
  nowPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 13,
    fontFamily: 'Inter_700Bold',
  },
  nowDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand,
    zIndex: 1,
  },
  nowDash: {
    flex: 1,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.brand,
    marginLeft: 4,
  },
  leafL: { position: 'absolute', left: 0, bottom: 0 },
  leafR: { position: 'absolute', right: 0, bottom: 0 },
  fab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
});
