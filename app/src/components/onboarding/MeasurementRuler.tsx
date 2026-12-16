import { useEffect, useMemo, useRef } from 'react';
import {
  PanResponder,
  Text,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/src/constants/colors';

const TICK_WIDTH = 12;
const RULER_HEIGHT = 96;
const VISIBLE_TICKS = 41;

type MeasurementRulerProps = {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  majorEvery?: number;
  width: number;
};

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function roundToStep(n: number, step: number) {
  return Number((Math.round(n / step) * step).toFixed(2));
}

/**
 * Pan-based measurement ruler — no FlatList/ScrollView list.
 * Fixes NativeWind + VirtualizedList crash on Height/Weight screens.
 */
export function MeasurementRuler({
  min,
  max,
  step = 0.5,
  value,
  onChange,
  majorEvery = 10,
  width,
}: MeasurementRulerProps) {
  const startValue = useRef(value);
  const lastEmitted = useRef(value);
  const propsRef = useRef({ min, max, step, onChange });

  useEffect(() => {
    propsRef.current = { min, max, step, onChange };
  }, [min, max, step, onChange]);

  const safeValue = clamp(roundToStep(value, step), min, max);

  useEffect(() => {
    lastEmitted.current = safeValue;
  }, [safeValue]);

  const ticks = useMemo(() => {
    const half = Math.floor(VISIBLE_TICKS / 2);
    const centerIndex = Math.round((safeValue - min) / step);
    const items: { key: string; value: number; offset: number }[] = [];

    for (let i = -half; i <= half; i += 1) {
      const idx = centerIndex + i;
      const tickValue = roundToStep(min + idx * step, step);
      if (tickValue < min - step / 2 || tickValue > max + step / 2) {
        continue;
      }
      items.push({
        key: `t-${idx}`,
        value: tickValue,
        offset: i * TICK_WIDTH,
      });
    }
    return items;
  }, [safeValue, min, max, step]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startValue.current = lastEmitted.current;
      },
      onPanResponderMove: (
        _evt: GestureResponderEvent,
        gesture: PanResponderGestureState,
      ) => {
        const { min: lo, max: hi, step: s, onChange: change } =
          propsRef.current;
        const deltaSteps = -gesture.dx / TICK_WIDTH;
        const next = clamp(
          roundToStep(startValue.current + deltaSteps * s, s),
          lo,
          hi,
        );
        if (next !== lastEmitted.current) {
          lastEmitted.current = next;
          change(next);
        }
      },
      onPanResponderRelease: (
        _evt: GestureResponderEvent,
        gesture: PanResponderGestureState,
      ) => {
        const { min: lo, max: hi, step: s, onChange: change } =
          propsRef.current;
        const deltaSteps = Math.round(-gesture.dx / TICK_WIDTH);
        const next = clamp(
          roundToStep(startValue.current + deltaSteps * s, s),
          lo,
          hi,
        );
        lastEmitted.current = next;
        change(next);
      },
    }),
  ).current;

  return (
    <View
      {...panResponder.panHandlers}
      style={{ width, height: RULER_HEIGHT, overflow: 'hidden' }}
    >
      <View
        style={{
          position: 'absolute',
          left: width / 2,
          bottom: 0,
          top: 0,
          width: 0,
        }}
      >
        {ticks.map((tick) => {
          const rem = ((tick.value % majorEvery) + majorEvery) % majorEvery;
          const isMajor = rem < step / 2 || rem > majorEvery - step / 2;
          const halfMajor = majorEvery / 2;
          const remHalf = ((tick.value % halfMajor) + halfMajor) % halfMajor;
          const isMid =
            !isMajor &&
            (remHalf < step / 2 || remHalf > halfMajor - step / 2);
          const atCenter = Math.abs(tick.offset) < TICK_WIDTH / 2;
          const distance = Math.abs(tick.offset) / TICK_WIDTH;
          const opacity = clamp(0.5 + (1 - distance / 16) * 0.5, 0.45, 1);
          const tickHeight = atCenter
            ? isMajor
              ? 44
              : 28
            : isMajor
              ? 34
              : isMid
                ? 24
                : 14;
          const tickWidth = atCenter ? 3 : isMajor ? 2 : 1.5;

          return (
            <View
              key={tick.key}
              style={{
                position: 'absolute',
                left: tick.offset - TICK_WIDTH / 2,
                width: TICK_WIDTH,
                height: RULER_HEIGHT,
                alignItems: 'center',
                justifyContent: 'flex-end',
                paddingBottom: 8,
                opacity,
              }}
            >
              {isMajor ? (
                <Text
                  style={{
                    position: 'absolute',
                    top: 4,
                    fontSize: atCenter ? 12 : 10,
                    color: atCenter
                      ? 'rgba(255,255,255,0.85)'
                      : 'rgba(255,255,255,0.35)',
                    fontFamily: 'Inter_500Medium',
                  }}
                >
                  {Number.isInteger(tick.value)
                    ? String(tick.value)
                    : tick.value.toFixed(1)}
                </Text>
              ) : null}
              <View
                style={{
                  width: tickWidth,
                  height: tickHeight,
                  borderRadius: 2,
                  backgroundColor: atCenter
                    ? 'rgba(255,255,255,0.9)'
                    : 'rgba(255,255,255,0.35)',
                }}
              />
            </View>
          );
        })}
      </View>

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.92)', 'rgba(0,0,0,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: width * 0.16,
          zIndex: 2,
        }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.92)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          bottom: 0,
          width: width * 0.16,
          zIndex: 2,
        }}
      />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: width / 2 - 2,
          bottom: 6,
          width: 4,
          height: 52,
          borderRadius: 2,
          backgroundColor: colors.primary,
          zIndex: 3,
        }}
      />
    </View>
  );
}
