import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  ChevronLeft,
  Clock3,
  Droplet,
  Drumstick,
  Flame,
  Pencil,
  Plus,
  Wheat,
} from 'lucide-react-native';
import { AddMealSheet } from '@/src/features/nutrition/components/AddMealSheet';
import { DailyIntakeSummary } from '@/src/features/nutrition/components/DailyIntakeSummary';
import {
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
  dateKeyOf,
  formatHour,
  getMealSections,
  mealTypeLabel,
  type CustomMealEntry,
  type MealSection,
  type MealStatus,
  type TimelineMeal,
} from '@/src/features/nutrition/data/mealsTimelineSeed';
import {
  reloadCustomMeals,
  useCustomMeals,
} from '@/src/features/nutrition/hooks/useCustomMeals';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import { safeNavigate, safePush } from '@/src/utils/safeNavigation';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_COL_W = 58;
const HOUR_ROW_H = 56;

const CARB_COLOR = '#34C759';
const PROTEIN_COLOR = '#FF9F0A';
const FAT_COLOR = '#0A84FF';

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Nutrition tab — Meals timeline with week strip and hourly meal cards.
 */
export function MealsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [selected, setSelected] = useState(() => new Date());
  const { meals: customMeals, upsert, remove } = useCustomMeals();
  const [sheet, setSheet] = useState<{
    hour: number;
    editing: CustomMealEntry | null;
  } | null>(null);

  const { refreshControl, refreshKey } = usePullToRefresh(reloadCustomMeals);

  const sections = useMemo(
    () => getMealSections(selected, customMeals),
    [selected, customMeals],
  );

  const openAdd = (hour?: number) => {
    const now = new Date().getHours();
    const fallback = Math.min(
      TIMELINE_END_HOUR,
      Math.max(TIMELINE_START_HOUR, now),
    );
    setSheet({ hour: hour ?? fallback, editing: null });
  };

  const openEdit = (id: string) => {
    const entry = customMeals.find((m) => m.id === id);
    if (entry) setSheet({ hour: entry.hour, editing: entry });
  };

  const dateLabel = isSameDay(selected, new Date())
    ? 'Today'
    : selected.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 12),
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else safeNavigate('/(tabs)/home');
            }}
            style={[
              styles.backBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <ChevronLeft size={20} color={colors.text} strokeWidth={2.2} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Meals
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Scan food"
          onPress={() =>
            safePush({
              pathname: '/scanner',
              params: { from: 'meals', date: dateKeyOf(selected) },
            })
          }
          hitSlop={8}
          style={[styles.scanBtn, { borderColor: colors.border }]}
        >
          <Image
            source={require('../../../../assets/images/meal-log/barcode-scanner.jpg')}
            contentFit="cover"
            style={styles.scanIcon}
          />
        </Pressable>
      </View>

      <WeekStrip selected={selected} onSelect={setSelected} />

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 16) + 170,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {sections.map((section) => (
          <TimelineSection
            key={section.key}
            section={section}
            onEditCustom={openEdit}
          />
        ))}
        <DailyIntakeSummary
          key={refreshKey}
          sections={sections}
          dateLabel={dateLabel}
        />
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add meal"
        onPress={() => openAdd()}
        style={[
          styles.fab,
          {
            backgroundColor: colors.inverse,
            bottom: Math.max(insets.bottom, 14) + 92,
          },
        ]}
      >
        <Plus size={18} color={colors.background} strokeWidth={2.6} />
        <Text style={[styles.fabText, { color: colors.background }]}>
          Add meal
        </Text>
      </Pressable>

      <AddMealSheet
        visible={sheet !== null}
        dateKey={dateKeyOf(selected)}
        dateLabel={dateLabel}
        initialHour={sheet?.hour ?? TIMELINE_START_HOUR}
        editing={sheet?.editing ?? null}
        onClose={() => setSheet(null)}
        onSave={(entry) => {
          upsert(entry);
          setSheet(null);
        }}
        onDelete={(id) => {
          remove(id);
          setSheet(null);
        }}
      />
    </View>
  );
}

function WeekStrip({
  selected,
  onSelect,
}: {
  selected: Date;
  onSelect: (date: Date) => void;
}) {
  const { colors } = useTheme();
  const today = new Date();
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(selected, i - 3)),
    [selected],
  );

  return (
    <View style={styles.weekRow}>
      {days.map((day) => {
        const active = isSameDay(day, selected);
        const isToday = isSameDay(day, today);
        return (
          <Pressable
            key={day.toDateString()}
            accessibilityRole="button"
            accessibilityLabel={day.toDateString()}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(day)}
            style={[
              styles.dayPill,
              active && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              style={[
                styles.dayName,
                {
                  color: active ? colors.primaryForeground : colors.textMuted,
                },
              ]}
            >
              {DAY_NAMES[day.getDay()]}
            </Text>
            <Text
              style={[
                styles.dayNum,
                { color: active ? colors.primaryForeground : colors.text },
              ]}
            >
              {day.getDate()}
            </Text>
            {isToday && !active ? (
              <View
                style={[styles.todayDot, { backgroundColor: colors.primary }]}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function TimelineSection({
  section,
  onEditCustom,
}: {
  section: MealSection;
  onEditCustom: (mealId: string) => void;
}) {
  const { colors } = useTheme();
  const hours: number[] = [];
  for (let h = section.startHour; h <= section.endHour; h += 1) hours.push(h);
  const sectionKcal = section.meals.reduce((sum, m) => sum + m.kcal, 0);

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {section.label}
        </Text>
        <Flame size={12} color={colors.textMuted} strokeWidth={2.2} />
        <Text style={[styles.sectionKcal, { color: colors.textMuted }]}>
          {sectionKcal} kcal
        </Text>
      </View>

      <View>
        <View
          pointerEvents="none"
          style={[styles.vLine, { backgroundColor: colors.border }]}
        />
        {hours.map((hour) => {
          const mealsAtHour = section.meals.filter((m) => m.hour === hour);

          if (mealsAtHour.length === 0) {
            return (
              <View key={hour} style={styles.hourRow}>
                <View style={styles.timeCol}>
                  <Text
                    style={[
                      styles.timeText,
                      {
                        color: colors.textMuted,
                        backgroundColor: colors.background,
                      },
                    ]}
                  >
                    {formatHour(hour)}
                  </Text>
                </View>
              </View>
            );
          }

          return (
            <View key={hour} style={styles.mealGroup}>
              {mealsAtHour.map((meal, i) => (
                <View key={meal.id} style={styles.mealRow}>
                  <View style={styles.timeCol}>
                    {i === 0 ? (
                      <View
                        style={[
                          styles.timePill,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Text
                          style={[
                            styles.timePillText,
                            { color: colors.primaryForeground },
                          ]}
                        >
                          {formatHour(hour)}
                        </Text>
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.timeDot,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    )}
                  </View>
                  <View
                    style={[styles.hLine, { backgroundColor: colors.primary }]}
                  />
                  <MealCard
                    meal={meal}
                    sectionLabel={section.label}
                    onEditCustom={onEditCustom}
                  />
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function MealCard({
  meal,
  sectionLabel,
  onEditCustom,
}: {
  meal: TimelineMeal;
  sectionLabel: string;
  onEditCustom: (mealId: string) => void;
}) {
  const { colors, isDark } = useTheme();

  const onEdit = () => {
    if (meal.custom) {
      onEditCustom(meal.id);
      return;
    }
    safePush({ pathname: '/meal-log', params: { meal: sectionLabel } });
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
        },
      ]}
    >
      <View style={styles.cardTop}>
        <Image
          source={meal.icon}
          contentFit="contain"
          style={styles.mealIcon}
        />
        <View style={[styles.kcalChip, { backgroundColor: colors.chip }]}>
          <Flame size={11} color={colors.textMuted} strokeWidth={2.4} />
          <Text style={[styles.kcalText, { color: colors.text }]}>
            {meal.kcal} kcal
          </Text>
        </View>
        <StatusBadge status={meal.status} />
        {meal.custom ? (
          <Text style={[styles.typeTag, { color: colors.textMuted }]}>
            {mealTypeLabel(meal.custom.type)}
          </Text>
        ) : null}
        <View style={styles.flex} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${meal.title}`}
          hitSlop={10}
          onPress={onEdit}
        >
          <Pencil size={17} color={colors.text} strokeWidth={2} />
        </Pressable>
      </View>

      <Text
        style={[styles.mealTitle, { color: colors.text }]}
        numberOfLines={2}
      >
        {meal.title}
      </Text>

      <View style={styles.macroRow}>
        <Macro
          Icon={Wheat}
          color={CARB_COLOR}
          value={meal.carbs}
          label="Carbs"
        />
        <Macro
          Icon={Drumstick}
          color={PROTEIN_COLOR}
          value={meal.protein}
          label="Protein"
        />
        <Macro Icon={Droplet} color={FAT_COLOR} value={meal.fat} label="Fat" />
      </View>
    </View>
  );
}

function Macro({
  Icon,
  color,
  value,
  label,
}: {
  Icon: typeof Wheat;
  color: string;
  value: number;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.macro} accessibilityLabel={`${label} ${value} grams`}>
      <Icon size={12} color={color} strokeWidth={2.4} />
      <Text style={[styles.macroText, { color: colors.textMuted }]}>
        {value}gr
      </Text>
    </View>
  );
}

function StatusBadge({ status }: { status: MealStatus }) {
  const { colors } = useTheme();
  if (status === 'done') {
    return (
      <View style={[styles.badge, { backgroundColor: CARB_COLOR }]}>
        <Check size={10} color="#FFFFFF" strokeWidth={3.4} />
      </View>
    );
  }
  if (status === 'pending') {
    return (
      <View style={[styles.badge, { backgroundColor: PROTEIN_COLOR }]}>
        <Clock3 size={10} color="#FFFFFF" strokeWidth={3} />
      </View>
    );
  }
  return (
    <View
      style={[
        styles.badge,
        styles.badgeOutline,
        { borderColor: colors.textMuted },
      ]}
    >
      <Clock3 size={9} color={colors.textMuted} strokeWidth={2.6} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_600SemiBold',
  },
  scanBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    overflow: 'hidden',
  },
  scanIcon: {
    width: '100%',
    height: '100%',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 14,
  },
  dayPill: {
    width: 44,
    paddingVertical: 8,
    borderRadius: 22,
    alignItems: 'center',
    gap: 4,
  },
  dayName: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
  },
  dayNum: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
  },
  todayDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 0,
  },
  scroll: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
    marginRight: 2,
  },
  sectionKcal: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  vLine: {
    position: 'absolute',
    left: TIME_COL_W / 2,
    top: 0,
    bottom: 0,
    width: 1,
  },
  hourRow: {
    height: HOUR_ROW_H,
    flexDirection: 'row',
    alignItems: 'center',
  },
  mealGroup: {
    paddingVertical: 6,
    gap: 10,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  typeTag: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
  fab: {
    position: 'absolute',
    right: 20,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  fabText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_700Bold',
  },
  timeCol: {
    width: TIME_COL_W,
    alignItems: 'center',
  },
  timeText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
    paddingVertical: 3,
    paddingHorizontal: 2,
  },
  timePill: {
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePillText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  hLine: {
    width: 10,
    height: 1.5,
    marginLeft: -4,
  },
  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mealIcon: {
    width: 26,
    height: 26,
  },
  kcalChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  kcalText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
  badge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOutline: {
    borderWidth: 1.2,
    backgroundColor: 'transparent',
  },
  mealTitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 19,
    fontFamily: 'Inter_600SemiBold',
  },
  macroRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  macro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  macroText: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
  },
});
