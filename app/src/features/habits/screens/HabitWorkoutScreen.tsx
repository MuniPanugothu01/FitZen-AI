import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronIcon,
  CrownIcon,
  DoneCheckIcon,
  DottedRing,
  FlameIcon,
  MoreDotsIcon,
  PencilIcon,
} from '@/src/features/habits/components/HabitIcons';
import { MONTHS, monthCells } from '@/src/features/habits/utils/habitCalendar';

const ORANGE = '#FF6A2A';
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const STREAK_START = 13;
const STREAK_END = 18;
const TODAY = 19;
const MISSED = new Set([4, 12]);
const BEST = 20;
const CURRENT = 7;
const GOAL_SEGS = 20;

/**
 * Workout habit detail — static layout matching the reference sheet.
 */
export function HabitWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(9);
  const cells = useMemo(() => monthCells(year, month), [year, month]);
  const seedMonth = year === 2026 && month === 9;

  function shiftMonth(delta: number) {
    const next = month + delta;
    if (next < 0) {
      setMonth(11);
      setYear((y) => y - 1);
    } else if (next > 11) {
      setMonth(0);
      setYear((y) => y + 1);
    } else {
      setMonth(next);
    }
  }

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 8) }]}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 12 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/stats');
          }}
          style={styles.backBtn}
        >
          <ChevronIcon dir="left" color="#111111" size={18} />
        </Pressable>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.kicker}>HABIT</Text>
            <Text style={styles.title}>Workout</Text>
            <Text style={styles.schedule}>Every day · 10:00</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Edit habit" style={styles.iconBtn}>
              <PencilIcon />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="More habit options" style={styles.iconBtn}>
              <MoreDotsIcon />
            </Pressable>
          </View>
        </View>

        <View style={styles.donePill}>
          <DoneCheckIcon />
          <Text style={styles.doneText}>
            Done today · <Text style={styles.doneTime}>10:12</Text>
          </Text>
        </View>

        <View style={styles.streakRow}>
          <View>
            <View style={styles.kickerRow}>
              <FlameIcon />
              <Text style={styles.kicker}>CURRENT STREAK</Text>
            </View>
            <View style={styles.bigRow}>
              <Text style={styles.bigNum}>7</Text>
              <Text style={styles.bigUnit}>days</Text>
            </View>
          </View>
          <View style={styles.bestCol}>
            <View style={styles.kickerRow}>
              <CrownIcon />
              <Text style={styles.kicker}>BEST</Text>
            </View>
            <View style={styles.bestRow}>
              <Text style={styles.bestNum}>20</Text>
              <Text style={styles.bestUnit}>days</Text>
            </View>
          </View>
        </View>

        <View style={styles.segRow}>
          {Array.from({ length: GOAL_SEGS }, (_, i) => (
            <View
              key={i}
              style={[
                styles.seg,
                i < CURRENT - 1 && styles.segOn,
                i === CURRENT - 1 && styles.segToday,
                i === GOAL_SEGS - 1 && styles.segLast,
              ]}
            />
          ))}
        </View>

        <View style={styles.goalRow}>
          <Text style={styles.goalText}>
            <Text style={styles.goalStrong}>{BEST - CURRENT} more days</Text>
            {' to beat your best'}
          </Text>
          <Text style={styles.goalMeta}>DAY {CURRENT}/{BEST}</Text>
        </View>

        <View style={styles.rule} />

        <View style={styles.monthRow}>
          <Text style={styles.monthTitle}>
            {MONTHS[month]} <Text style={styles.monthYear}>{year}</Text>
          </Text>
          <View style={styles.monthNav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => shiftMonth(-1)}
              style={styles.navBtn}
            >
              <ChevronIcon dir="left" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={() => shiftMonth(1)}
              style={styles.navBtn}
            >
              <ChevronIcon dir="right" />
            </Pressable>
          </View>
        </View>
        {seedMonth ? <Text style={styles.daysDone}>17 OF 19 DAYS DONE</Text> : null}

        <View style={styles.weekHead}>
          {WEEK.map((d, i) => (
            <Text key={`${d}${i}`} style={styles.weekDay}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {Array.from({ length: cells.length / 7 }, (_, row) => (
            <View key={row} style={styles.weekRow}>
              {cells.slice(row * 7, row * 7 + 7).map((day, col) => (
                <DayCell
                  key={`${row}-${col}`}
                  day={day}
                  seedMonth={seedMonth}
                  prev={cells[row * 7 + col - 1] ?? null}
                  next={cells[row * 7 + col + 1] ?? null}
                />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function inStreak(day: number | null, seedMonth: boolean) {
  return !!seedMonth && day != null && day >= STREAK_START && day <= STREAK_END;
}

function isDoneFill(day: number | null, seedMonth: boolean) {
  return !!seedMonth && day != null && day >= 1 && day <= 11 && !MISSED.has(day);
}

function DayCell({
  day,
  seedMonth,
  prev,
  next,
}: {
  day: number | null;
  seedMonth: boolean;
  prev: number | null;
  next: number | null;
}) {
  if (day == null) return <View style={styles.dayCell} />;

  const streak = inStreak(day, seedMonth);
  const today = seedMonth && day === TODAY;
  const missed = seedMonth && MISSED.has(day);
  const doneFill = isDoneFill(day, seedMonth);
  const leftJoin = streak && inStreak(prev, seedMonth);
  const rightJoin = streak && inStreak(next, seedMonth);
  const fillJoinL = doneFill && isDoneFill(prev, seedMonth);
  const fillJoinR = doneFill && isDoneFill(next, seedMonth);

  return (
    <View style={styles.dayCell}>
      {doneFill ? (
        <View
          style={[
            styles.doneFill,
            fillJoinL && styles.doneBarJoinL,
            fillJoinR && styles.doneBarJoinR,
          ]}
        />
      ) : null}
      {missed ? (
        <View style={styles.missedRing}>
          <DottedRing />
        </View>
      ) : null}
      {streak ? (
        <View
          style={[
            styles.doneBar,
            leftJoin && styles.doneBarJoinL,
            rightJoin && styles.doneBarJoinR,
          ]}
        />
      ) : null}
      {today ? <View style={styles.todayTrack} /> : null}
      {today ? <View style={styles.todayRing} /> : null}
      <Text
        style={[
          styles.dayNum,
          (doneFill || missed) && styles.dayNumSoft,
          streak && styles.dayNumOn,
          today && styles.dayNumToday,
        ]}
      >
        {day}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  scroll: { flex: 1 },
  backBtn: {
    marginTop: 8,
    marginLeft: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#F2F2F2',
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerCopy: { flex: 1, paddingRight: 12 },
  kicker: {
    color: '#8E8E93',
    fontSize: 11,
    letterSpacing: 1.1,
    fontFamily: 'Inter_600SemiBold',
  },
  title: {
    marginTop: 4,
    color: '#FFFFFF',
    fontSize: 34,
    lineHeight: 40,
    fontFamily: 'Inter_700Bold',
  },
  schedule: {
    marginTop: 4,
    color: '#8E8E93',
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  headerActions: { flexDirection: 'row', gap: 10, paddingTop: 6 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2E2E32',
    backgroundColor: '#1C1C1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donePill: {
    marginTop: 16,
    marginHorizontal: 20,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1C1C1E',
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  doneText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'Inter_500Medium' },
  doneTime: { color: '#C8C8C8', fontFamily: 'Inter_400Regular' },
  streakRow: {
    marginTop: 22,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bigRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 6, gap: 8 },
  bigNum: {
    color: '#FFFFFF',
    fontSize: 64,
    lineHeight: 68,
    fontFamily: 'Inter_700Bold',
  },
  bigUnit: {
    color: '#8E8E93',
    fontSize: 18,
    lineHeight: 28,
    marginBottom: 8,
    fontFamily: 'Inter_400Regular',
  },
  bestCol: { alignItems: 'flex-end', paddingBottom: 10 },
  bestRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 6, gap: 4 },
  bestNum: { color: '#FFFFFF', fontSize: 22, lineHeight: 26, fontFamily: 'Inter_700Bold' },
  bestUnit: { color: '#8E8E93', fontSize: 13, marginBottom: 2, fontFamily: 'Inter_400Regular' },
  segRow: {
    marginTop: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    gap: 4,
  },
  seg: {
    flex: 1,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#2A2A2E',
  },
  segOn: { backgroundColor: ORANGE },
  segToday: { backgroundColor: '#FFFFFF' },
  segLast: {
    backgroundColor: 'transparent',
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: '#5A5A5E',
  },
  goalRow: {
    marginTop: 10,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalText: { color: '#8E8E93', fontSize: 13, fontFamily: 'Inter_400Regular' },
  goalStrong: { color: '#FFFFFF', fontFamily: 'Inter_600SemiBold' },
  goalMeta: {
    color: '#8E8E93',
    fontSize: 11,
    letterSpacing: 0.6,
    fontFamily: 'Inter_600SemiBold',
  },
  rule: {
    marginTop: 18,
    marginHorizontal: 20,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#2C2C2E',
  },
  monthRow: {
    marginTop: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthTitle: { color: '#FFFFFF', fontSize: 22, fontFamily: 'Inter_700Bold' },
  monthYear: { color: '#8E8E93', fontFamily: 'Inter_500Medium' },
  monthNav: { flexDirection: 'row', gap: 8 },
  navBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1C1C1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysDone: {
    marginTop: 6,
    paddingHorizontal: 20,
    color: '#8E8E93',
    fontSize: 11,
    letterSpacing: 0.8,
    fontFamily: 'Inter_600SemiBold',
  },
  weekHead: {
    marginTop: 16,
    paddingHorizontal: 12,
    flexDirection: 'row',
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    color: '#6E6E73',
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  grid: { marginTop: 8, paddingHorizontal: 12, gap: 10 },
  weekRow: { flexDirection: 'row', height: 44, gap: 8 },
  dayCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  doneFill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#1E1E20',
    borderRadius: 22,
  },

  missedRing: {
    position: 'absolute',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBar: {
    ...StyleSheet.absoluteFill,
    backgroundColor: ORANGE,
    borderRadius: 22,
  },
  doneBarJoinL: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0, left: -8 },
  doneBarJoinR: { borderTopRightRadius: 0, borderBottomRightRadius: 0, right: -8 },
  todayTrack: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    right: 12,
    backgroundColor: ORANGE,
    borderRadius: 22,
  },
  todayRing: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
  },
  dayNum: { color: '#8E8E93', fontSize: 14, fontFamily: 'Inter_500Medium', zIndex: 1 },
  dayNumSoft: { color: '#D0D0D0' },
  dayNumOn: { color: '#FFFFFF', fontFamily: 'Inter_600SemiBold' },
  dayNumToday: { color: '#111111', fontFamily: 'Inter_700Bold' },
});
