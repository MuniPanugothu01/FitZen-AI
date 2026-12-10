import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import type { Trainer } from '@/src/features/coach/data/trainers';
import { TrainerCard } from '@/src/features/coach/components/TrainerCard';
import { useTheme } from '@/src/theme/ThemeContext';

const BACK_SCALE = 0.92;
const HIDDEN_SCALE = 0.86;
const CARD_RATIO = 1.28;

type Props = {
  trainers: Trainer[];
  /** Full width available for the deck (front card + peeking card). */
  width: number;
  index: number;
  onIndexChange: (index: number) => void;
  onSwipeActive?: (active: boolean) => void;
};

/**
 * Stacked trainer cards — the next card peeks out on the right; swipe left to
 * bring it forward, swipe right to bring the previous card back.
 */
export function TrainerDeck({
  trainers,
  width,
  index,
  onIndexChange,
  onSwipeActive,
}: Props) {
  const { colors } = useTheme();
  const peek = Math.round(width * 0.06);
  const cardW = width - peek;
  const cardH = Math.round(cardW * CARD_RATIO);
  const restTx = Math.round((cardW * (1 - BACK_SCALE)) / 2 + peek);

  const [drag] = useState(() => new Animated.Value(0));
  const animating = useRef(false);
  const latest = useRef({ index, count: trainers.length, cardW });

  useEffect(() => {
    latest.current = { index, count: trainers.length, cardW };
  });

  useLayoutEffect(() => {
    drag.setValue(0);
    animating.current = false;
  }, [index, drag]);

  const settle = (toValue: number, done?: () => void) => {
    Animated.timing(drag, {
      toValue,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) done?.();
    });
  };

  const springBack = () => {
    Animated.spring(drag, {
      toValue: 0,
      useNativeDriver: true,
      damping: 18,
      stiffness: 200,
    }).start();
  };

  const handlers = useRef({ settle, springBack, onIndexChange, onSwipeActive });
  useEffect(() => {
    handlers.current = { settle, springBack, onIndexChange, onSwipeActive };
  });

  // Refs are only read inside the gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        !animating.current &&
        Math.abs(g.dx) > 8 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => handlers.current.onSwipeActive?.(true),
      onPanResponderMove: (_, g) => {
        const { index: i, count, cardW: w } = latest.current;
        const atEnd = g.dx < 0 && i >= count - 1;
        const atStart = g.dx > 0 && i <= 0;
        const dx = atEnd || atStart ? g.dx * 0.25 : g.dx;
        drag.setValue(Math.max(-w * 1.5, Math.min(w, dx)));
      },
      onPanResponderRelease: (_, g) => {
        const h = handlers.current;
        const { index: i, count, cardW: w } = latest.current;
        h.onSwipeActive?.(false);
        const goNext = (g.dx < -w * 0.25 || g.vx < -0.5) && i < count - 1;
        const goPrev = (g.dx > w * 0.25 || g.vx > 0.5) && i > 0;
        if (goNext) {
          animating.current = true;
          h.settle(-w * 1.5, () => h.onIndexChange(i + 1));
        } else if (goPrev) {
          animating.current = true;
          h.settle(w, () => h.onIndexChange(i - 1));
        } else {
          h.springBack();
        }
      },
      onPanResponderTerminate: () => {
        handlers.current.onSwipeActive?.(false);
        handlers.current.springBack();
      },
    }),
  );

  const hasPrev = index > 0;
  const prev = hasPrev ? trainers[index - 1] : null;
  const front = trainers[index];
  const second = trainers[index + 1];
  const third = trainers[index + 2];

  const frontStyle = {
    zIndex: 3,
    transform: [
      {
        translateX: drag.interpolate({
          inputRange: [-cardW * 1.5, 0, cardW],
          outputRange: [-cardW * 1.5, 0, hasPrev ? restTx : cardW * 0.25],
          extrapolate: 'clamp' as const,
        }),
      },
      {
        scale: drag.interpolate({
          inputRange: [0, cardW],
          outputRange: [1, hasPrev ? BACK_SCALE : 1],
          extrapolate: 'clamp' as const,
        }),
      },
      {
        rotate: drag.interpolate({
          inputRange: [-cardW, 0],
          outputRange: ['-7deg', '0deg'],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  const secondStyle = {
    zIndex: 2,
    opacity: drag.interpolate({
      inputRange: [0, cardW],
      outputRange: [1, hasPrev ? 0 : 1],
      extrapolate: 'clamp' as const,
    }),
    transform: [
      {
        translateX: drag.interpolate({
          inputRange: [-cardW, 0],
          outputRange: [0, restTx],
          extrapolate: 'clamp' as const,
        }),
      },
      {
        scale: drag.interpolate({
          inputRange: [-cardW, 0],
          outputRange: [1, BACK_SCALE],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  const thirdStyle = {
    zIndex: 1,
    opacity: drag.interpolate({
      inputRange: [-cardW, 0],
      outputRange: [1, 0],
      extrapolate: 'clamp' as const,
    }),
    transform: [
      { translateX: restTx },
      {
        scale: drag.interpolate({
          inputRange: [-cardW, 0],
          outputRange: [BACK_SCALE, HIDDEN_SCALE],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  const prevStyle = {
    zIndex: 4,
    transform: [
      {
        translateX: drag.interpolate({
          inputRange: [0, cardW],
          outputRange: [-cardW * 1.5, 0],
          extrapolate: 'clamp' as const,
        }),
      },
      {
        rotate: drag.interpolate({
          inputRange: [0, cardW],
          outputRange: ['-7deg', '0deg'],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };

  if (!front) return null;

  return (
    <View>
      <View
        {...pan.panHandlers}
        style={{ width, height: cardH }}
        accessibilityHint="Swipe left or right to browse trainers"
      >
        {third ? (
          <Animated.View
            key={third.id}
            pointerEvents="none"
            style={[styles.slot, thirdStyle]}
          >
            <TrainerCard trainer={third} width={cardW} height={cardH} />
          </Animated.View>
        ) : null}
        {second ? (
          <Animated.View
            key={second.id}
            pointerEvents="none"
            style={[styles.slot, secondStyle]}
          >
            <TrainerCard trainer={second} width={cardW} height={cardH} />
          </Animated.View>
        ) : null}
        <Animated.View key={front.id} style={[styles.slot, frontStyle]}>
          <TrainerCard trainer={front} width={cardW} height={cardH} />
        </Animated.View>
        {prev ? (
          <Animated.View
            key={prev.id}
            pointerEvents="none"
            style={[styles.slot, prevStyle]}
          >
            <TrainerCard trainer={prev} width={cardW} height={cardH} />
          </Animated.View>
        ) : null}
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
