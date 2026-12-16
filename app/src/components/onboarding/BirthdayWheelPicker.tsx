import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Text,
  View,
} from 'react-native';
import { colors } from '@/src/constants/colors';
import type { BirthdayValue } from '@/src/types/onboarding';

const ITEM_HEIGHT = 42;
const VISIBLE_ROWS = 5;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

type BirthdayWheelPickerProps = {
  value: BirthdayValue;
  onChange: (next: BirthdayValue) => void;
};

function daysInMonth(month: number, year: number) {
  return new Date(year, month + 1, 0).getDate();
}

function WheelColumn({
  data,
  selectedIndex,
  onSelect,
  flex = 1,
}: {
  data: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  flex?: number;
}) {
  const listRef = useRef<FlatList<string>>(null);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const padding = (PICKER_HEIGHT - ITEM_HEIGHT) / 2;
  const scrolling = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Row the wheel is resting on; the parent echoes it back as selectedIndex. */
  const restingIndex = useRef(selectedIndex);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(
    () => () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    [],
  );

  // Only follow external changes (e.g. day clamped after a month change);
  // never pull the wheel back while the user is scrolling it.
  useEffect(() => {
    if (scrolling.current || selectedIndex === restingIndex.current) return;
    restingIndex.current = selectedIndex;
    setActiveIndex(selectedIndex);
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        offset: selectedIndex * ITEM_HEIGHT,
        animated: false,
      });
    });
  }, [selectedIndex, data.length]);

  const clampIndex = useCallback(
    (offsetY: number) =>
      Math.max(0, Math.min(Math.round(offsetY / ITEM_HEIGHT), data.length - 1)),
    [data.length],
  );

  const settle = useCallback(
    (offsetY: number) => {
      if (settleTimer.current) {
        clearTimeout(settleTimer.current);
        settleTimer.current = null;
      }
      scrolling.current = false;
      const index = clampIndex(offsetY);
      setActiveIndex(index);
      if (Math.abs(offsetY - index * ITEM_HEIGHT) > 1) {
        listRef.current?.scrollToOffset({ offset: index * ITEM_HEIGHT, animated: true });
      }
      if (index !== restingIndex.current) {
        restingIndex.current = index;
        onSelectRef.current(index);
      }
    },
    [clampIndex],
  );

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setActiveIndex(clampIndex(event.nativeEvent.contentOffset.y));
    },
    [clampIndex],
  );

  return (
    <View style={{ flex, height: PICKER_HEIGHT }}>
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(item, index) => `${item}-${index}`}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        snapToAlignment="start"
        disableIntervalMomentum
        decelerationRate="fast"
        bounces
        nestedScrollEnabled
        scrollEnabled
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingVertical: padding }}
        getItemLayout={(_, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        initialScrollIndex={Math.max(0, Math.min(selectedIndex, data.length - 1))}
        onScrollBeginDrag={() => {
          scrolling.current = true;
          if (settleTimer.current) {
            clearTimeout(settleTimer.current);
            settleTimer.current = null;
          }
        }}
        onMomentumScrollBegin={() => {
          // A fling follows the drag; wait for momentum to end.
          scrolling.current = true;
          if (settleTimer.current) {
            clearTimeout(settleTimer.current);
            settleTimer.current = null;
          }
        }}
        onScroll={onScroll}
        onMomentumScrollEnd={(event) => {
          settle(event.nativeEvent.contentOffset.y);
        }}
        onScrollEndDrag={(event) => {
          // Android often reports velocity 0 even when momentum follows, so
          // settle only if no momentum scroll starts shortly after release.
          const offsetY = event.nativeEvent.contentOffset.y;
          if (settleTimer.current) clearTimeout(settleTimer.current);
          settleTimer.current = setTimeout(() => settle(offsetY), 150);
        }}
        onScrollToIndexFailed={({ index }) => {
          requestAnimationFrame(() => {
            listRef.current?.scrollToOffset({
              offset: index * ITEM_HEIGHT,
              animated: false,
            });
          });
        }}
        renderItem={({ item, index }) => {
          const selected = index === activeIndex;
          return (
            <View
              style={{
                height: ITEM_HEIGHT,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                className={
                  selected
                    ? 'font-semibold text-[18px]'
                    : 'font-medium text-[16px]'
                }
                style={{
                  color: selected ? colors.white : 'rgba(255,255,255,0.28)',
                }}
              >
                {item}
              </Text>
            </View>
          );
        }}
      />
    </View>
  );
}

export function BirthdayWheelPicker({
  value,
  onChange,
}: BirthdayWheelPickerProps) {
  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear; y >= 1950; y -= 1) {
      list.push(y);
    }
    return list;
  }, [currentYear]);

  const maxDay = daysInMonth(value.month, value.year);
  const days = useMemo(
    () => Array.from({ length: maxDay }, (_, i) => String(i + 1)),
    [maxDay],
  );

  const yearIndex = Math.max(0, years.indexOf(value.year));
  const dayIndex = Math.max(0, Math.min(value.day - 1, days.length - 1));

  return (
    <View style={{ height: PICKER_HEIGHT, marginHorizontal: 8 }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          top: (PICKER_HEIGHT - ITEM_HEIGHT) / 2,
          height: ITEM_HEIGHT,
          borderRadius: 999,
          backgroundColor: 'rgba(255,255,255,0.1)',
          zIndex: 0,
        }}
      />

      <View className="z-10 flex-row" style={{ height: PICKER_HEIGHT }}>
        <WheelColumn
          data={MONTHS}
          selectedIndex={value.month}
          flex={1.1}
          onSelect={(month) => {
            const nextMax = daysInMonth(month, value.year);
            onChange({
              month,
              year: value.year,
              day: Math.min(value.day, nextMax),
            });
          }}
        />
        <WheelColumn
          data={days}
          selectedIndex={dayIndex}
          flex={0.8}
          onSelect={(index) => {
            onChange({ ...value, day: index + 1 });
          }}
        />
        <WheelColumn
          data={years.map(String)}
          selectedIndex={yearIndex}
          flex={1.1}
          onSelect={(index) => {
            const year = years[index] ?? value.year;
            const nextMax = daysInMonth(value.month, year);
            onChange({
              month: value.month,
              year,
              day: Math.min(value.day, nextMax),
            });
          }}
        />
      </View>
    </View>
  );
}
