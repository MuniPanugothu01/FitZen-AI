import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import type { Trainer } from '@/src/features/coach/data/trainers';
import { TrainerCard } from '@/src/features/coach/components/TrainerCard';
import { nextDeckIndex, prevDeckIndex } from '@/src/features/coach/utils/trainerWash';
import { useTheme } from '@/src/theme/ThemeContext';

const BACK_SCALE = 0.92;
const HIDDEN_SCALE = 0.86;
const CARD_RATIO = 1.28;
const AUTO_MS = 4000;
const TUCK_MS = 460;

type Props = {
  trainers: Trainer[];
  /** Full width available for the deck (front card + peeking card). */
  width: number;
  index: number;
  onIndexChange: (index: number) => void;
  onSwipeActive?: (active: boolean) => void;
  autoPlay?: boolean;
};

/**
 * Stacked trainer cards. Every 4s, or on a right-to-left swipe, the front card
 * moves right and tucks under the remaining cards while the next card comes forward.
 */
export function TrainerDeck({
  trainers,
  width,
  index,
  onIndexChange,
  onSwipeActive,
  autoPlay = true,
}: Props) {
  const { colors } = useTheme();
  const peek = Math.round(width * 0.06);
  const cardW = width - peek;
  const cardH = Math.round(cardW * CARD_RATIO);
  const restTx = Math.round((cardW * (1 - BACK_SCALE)) / 2 + peek);
  const tuckTx = restTx + Math.round(cardW * 0.16);
  const count = trainers.length;

  const [progress] = useState(() => new Animated.Value(0));
  const [under, setUnder] = useState(false);
  const animating = useRef(false);
  const paused = useRef(false);
  const latest = useRef({ index, count, cardW, onIndexChange, onSwipeActive });

  useEffect(() => {
    latest.current = { index, count, cardW, onIndexChange, onSwipeActive };
  });

  useLayoutEffect(() => {
    progress.setValue(0);
    animating.current = false;
  }, [index, progress]);

  useEffect(() => {
    const id = progress.addListener(({ value }) => setUnder(value > 0.08));
    return () => progress.removeListener(id);
  }, [progress]);

  const settle = (toValue: number, done?: () => void) => {
    Animated.timing(progress, {
      toValue,
      duration: TUCK_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) done?.();
    });
  };

  const springBack = () => {
    Animated.spring(progress, {
      toValue: 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 200,
    }).start();
  };

  const advance = () => {
    const { index: i, count: n, onIndexChange: change } = latest.current;
    if (animating.current || n < 2) return;
    animating.current = true;
    settle(1, () => change(nextDeckIndex(i, n)));
  };

  const handlers = useRef({ settle, springBack, advance, onSwipeActive });
  useEffect(() => {
    handlers.current = { settle, springBack, advance, onSwipeActive };
  });

  useEffect(() => {
    if (!autoPlay || count < 2) return;
    const timer = setTimeout(() => {
      if (!paused.current) handlers.current.advance();
    }, AUTO_MS);
    return () => clearTimeout(timer);
  }, [autoPlay, count, index]);

  // Refs are only read inside the gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !animating.current &&
        Math.abs(g.dx) > 8 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        paused.current = true;
        handlers.current.onSwipeActive?.(true);
      },
      onPanResponderMove: (_, g) => {
        const { count: n, cardW: w } = latest.current;
        if (n < 2) return;
        if (g.dx < 0) progress.setValue(Math.min(1, -g.dx / (w * 0.42)));
        else progress.setValue(0);
      },
      onPanResponderRelease: (_, g) => {
        const h = handlers.current;
        const { index: i, count: n, cardW: w } = latest.current;
        paused.current = false;
        h.onSwipeActive?.(false);
        const goNext = n > 1 && (g.dx < -w * 0.18 || g.vx < -0.45);
        const goPrev = n > 1 && (g.dx > w * 0.22 || g.vx > 0.5);
        if (goNext) {
          animating.current = true;
          h.settle(1, () => latest.current.onIndexChange(nextDeckIndex(i, n)));
        } else if (goPrev) {
          latest.current.onIndexChange(prevDeckIndex(i, n));
        } else {
          h.springBack();
        }
      },
      onPanResponderTerminate: () => {
        paused.current = false;
        handlers.current.onSwipeActive?.(false);
        handlers.current.springBack();
      },
    }),
  );

  if (count === 0) return null;

  const at = (offset: number) => trainers[(index + offset + count) % count];
  const front = at(0);
  const second = count > 1 ? at(1) : null;
  const third = count > 2 ? at(2) : null;

  const frontStyle = {
    zIndex: under ? 1 : 4,
    opacity: progress.interpolate({
      inputRange: [0, 0.42, 1],
      outputRange: [1, 0.18, 0],
      extrapolate: 'clamp' as const,
    }),
    transform: [
      {
        translateX: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, tuckTx],
          extrapolate: 'clamp' as const,
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [1, BACK_SCALE],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  const secondStyle = {
    zIndex: under ? 4 : 3,
    transform: [
      {
        translateX: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [restTx, 0],
          extrapolate: 'clamp' as const,
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [BACK_SCALE, 1],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  const thirdStyle = {
    zIndex: 2,
    opacity: progress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
      extrapolate: 'clamp' as const,
    }),
    transform: [
      { translateX: restTx },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [HIDDEN_SCALE, BACK_SCALE],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  return (
    <View>
      <View
        {...pan.panHandlers}
        style={{ width, height: cardH }}
        accessibilityHint="Swipe right to left to send this trainer under the stack"
      >
        {third ? (
          <Animated.View key={third.id} pointerEvents="none" style={[styles.slot, thirdStyle]}>
            <TrainerCard trainer={third} width={cardW} height={cardH} />
          </Animated.View>
        ) : null}
        {second ? (
          <Animated.View key={second.id} pointerEvents="none" style={[styles.slot, secondStyle]}>
            <TrainerCard trainer={second} width={cardW} height={cardH} />
          </Animated.View>
        ) : null}
        <Animated.View key={front.id} style={[styles.slot, frontStyle]}>
          <TrainerCard trainer={front} width={cardW} height={cardH} />
        </Animated.View>
      </View>

      <View style={styles.dots}>
        {trainers.map((t, i) => (
          <View
            key={t.id}
            style={[
              styles.dot,
              i === index
                ? [styles.dotActive, { backgroundColor: colors.primary }]
                : { backgroundColor: colors.track },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  dots: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  dotActive: {
    width: 22,
  },
});
