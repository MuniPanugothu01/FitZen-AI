import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/src/constants/colors';

type DayItem = {
  key: string;
  label: string;
  date: number;
  fullDate: Date;
  isToday: boolean;
};

type Props = {
  selected: Date;
  onSelect: (date: Date) => void;
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildWeek(anchor: Date): DayItem[] {
  const today = startOfDay(new Date());
  const center = startOfDay(anchor);

  // Keep the selected/present date in the middle of the strip.
  return Array.from({ length: 7 }, (_, index) => {
    const fullDate = new Date(center);
    fullDate.setDate(center.getDate() + (index - 3));
    return {
      key: fullDate.toISOString(),
      label: DAY_LABELS[fullDate.getDay()],
      date: fullDate.getDate(),
      fullDate,
      isToday: sameDay(fullDate, today),
    };
  });
}

export function WeekDateStrip({ selected, onSelect }: Props) {
  const days = useMemo(() => buildWeek(selected), [selected]);

  return (
    <View style={styles.row}>
      {days.map((day) => {
        const isSelected = sameDay(day.fullDate, selected);
        return (
          <Pressable
            key={day.key}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(day.fullDate)}
            style={styles.item}
          >
            <Text
              style={[
                styles.dayLabel,
                isSelected && styles.dayLabelSelected,
                !isSelected && styles.dayLabelMuted,
              ]}
            >
              {day.label}
            </Text>
            <View style={[styles.dateCircle, isSelected && styles.dateCircleSelected]}>
              <Text
                style={[
                  styles.dateText,
                  isSelected && styles.dateTextSelected,
                  !isSelected && styles.dateTextMuted,
                ]}
              >
                {day.date}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  item: {
    alignItems: 'center',
    width: 46,
    gap: 10,
  },
  dayLabel: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  dayLabelSelected: {
    color: '#111111',
    fontFamily: 'Inter_700Bold',
  },
  dayLabelMuted: {
    color: '#B0B0B0',
  },
  dateCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCircleSelected: {
    backgroundColor: colors.primary,
  },
  dateText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  dateTextSelected: {
    color: '#111111',
    fontFamily: 'Inter_700Bold',
  },
  dateTextMuted: {
    color: '#B0B0B0',
  },
});
