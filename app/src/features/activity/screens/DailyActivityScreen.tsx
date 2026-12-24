import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  Image,
  type ImageContentFit,
  type ImageContentPosition,
  type ImageSource,
} from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CalendarDays,
  ChevronLeft,
  Dumbbell,
  Flame,
} from 'lucide-react-native';
import {
  ADAPTIVE_PLANS,
  type AdaptivePlanItem,
} from '@/src/features/activity/data/adaptivePlanSeed';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';

const TIMELINE_W = 34;
const BUBBLE = 24;
const CARD_GAP = 18;
const BUBBLE_TOP = 14;
const LAST_LINE_H = 72;
const SIDE_PEEK = 18;
const SWIPE_X = 64;
const SWIPE_VEL = 700;

/**
 * Adaptive Plan — reference-style full-bleed cover images;
 * swipe left updates workout image + copy; prev/next edges peek.
 */
export function DailyActivityScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { height: winH } = useWindowDimensions();
  const { refreshControl } = usePullToRefresh();

  const cardH = Math.min(248, Math.max(220, winH * 0.3));
  const rowH = cardH + CARD_GAP;
  const connectLineH = Math.max(40, rowH - BUBBLE - 5);
  const bottomPad = Math.max(insets.bottom, 16) + 28;
  const trackColor = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.18)';
  const trackMid = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)';
  const trackEnd = isDark ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)';

  const screen = useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, backgroundColor: colors.background },
        header: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingBottom: 8,
        },
        roundBtn: {
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: isDark ? colors.surface : colors.card,
        },
        headerTitle: {
          fontSize: 17,
          lineHeight: 22,
          fontFamily: 'Inter_600SemiBold',
          color: colors.text,
        },
        intro: {
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 10,
        },
        introTitle: {
          fontSize: 30,
          lineHeight: 36,
          fontFamily: 'Inter_700Bold',
          color: colors.text,
        },
        introSub: {
          marginTop: 6,
          fontSize: 14,
          lineHeight: 19,
          fontFamily: 'Inter_400Regular',
          color: colors.textMuted,
        },
      }),
    [colors, isDark],
  );

  return (
    <GestureHandlerRootView
      style={[screen.root, { paddingTop: Math.max(insets.top, 10) }]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={screen.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.navigate('/(tabs)/ai-coach');
          }}
          style={screen.roundBtn}
        >
          <ChevronLeft size={22} color={colors.text} strokeWidth={2.4} />
        </Pressable>

        <Text style={screen.headerTitle}>Daily Activity</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open calendar"
          style={screen.roundBtn}
        >
          <CalendarDays size={20} color={colors.text} strokeWidth={2.2} />
        </Pressable>
      </View>

      <View style={screen.intro}>
        <Text style={screen.introTitle}>Adaptive Plan</Text>
        <Text style={screen.introSub}>
          Today{"'"}s plan (Rewritten 3 times)
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        bounces
        decelerationRate="normal"
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingTop: 4,
          paddingBottom: bottomPad,
          paddingHorizontal: 16,
        }}
      >
        {ADAPTIVE_PLANS.map((item, index) => (
          <PlanCard
            key={item.id}
            item={item}
            index={index}
            cardH={cardH}
            rowH={rowH}
            connectLineH={connectLineH}
            isDark={isDark}
            textColor={colors.text}
            mutedColor={colors.textMuted}
            cardBg={isDark ? colors.card : '#FFFFFF'}
            innerBg={isDark ? colors.surface : '#F2F2F4'}
            trackColor={trackColor}
            trackMid={trackMid}
            trackEnd={trackEnd}
          />
        ))}
      </ScrollView>
    </GestureHandlerRootView>
  );
}

function PlanCard({
  item,
  index,
  cardH,
  rowH,
  connectLineH,
  isDark,
  textColor,
  mutedColor,
  cardBg,
  innerBg,
  trackColor,
  trackMid,
  trackEnd,
}: {
  item: AdaptivePlanItem;
  index: number;
  cardH: number;
  rowH: number;
  connectLineH: number;
  isDark: boolean;
  textColor: string;
  mutedColor: string;
  cardBg: string;
  innerBg: string;
  trackColor: string;
  trackMid: string;
  trackEnd: string;
}) {
  const slides = item.slides;
  const [slideIndex, setSlideIndex] = useState(0);
  const dragX = useSharedValue(0);
  const isLast = index === ADAPTIVE_PLANS.length - 1;
  const lineH = isLast ? LAST_LINE_H : connectLineH;
  const slide = slides[slideIndex] ?? slides[0];
  const slideImage = isDark ? slide.images.dark : slide.images.light;
  const hasPrev = slideIndex > 0;
  const hasNext = slideIndex < slides.length - 1;
  const hasNextFar = slideIndex < slides.length - 2;
  const prevSlide = hasPrev ? slides[slideIndex - 1] : null;
  const nextSlide = hasNext ? slides[slideIndex + 1] : null;
  const nextFarSlide = hasNextFar ? slides[slideIndex + 2] : null;
  const leftInset = hasPrev ? SIDE_PEEK : 0;
  const rightInset = hasNextFar ? SIDE_PEEK * 1.65 : hasNext ? SIDE_PEEK : 0;

  /** Same left→right fade as WorkoutDayCard. */
  const workoutGradient = isDark
    ? ([
        '#121212',
        'rgba(18,18,18,0.96)',
        'rgba(18,18,18,0.4)',
        'rgba(18,18,18,0)',
      ] as const)
    : ([
        '#F2F2F4',
        'rgba(242,242,244,0.96)',
        'rgba(242,242,244,0.45)',
        'rgba(242,242,244,0)',
      ] as const);

  const goNext = () => {
    setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
  };

  const goPrev = () => {
    setSlideIndex((i) => Math.max(0, i - 1));
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-22, 22])
    .onUpdate((e) => {
      const minX = hasNext ? -280 : -36;
      const maxX = hasPrev ? 280 : 36;
      dragX.value = Math.min(maxX, Math.max(minX, e.translationX));
    })
    .onEnd((e) => {
      const toNext =
        hasNext && (dragX.value < -SWIPE_X || e.velocityX < -SWIPE_VEL);
      const toPrev =
        hasPrev && (dragX.value > SWIPE_X || e.velocityX > SWIPE_VEL);

      if (toNext) {
        dragX.value = withTiming(-320, { duration: 180 }, (done) => {
          if (done) {
            runOnJS(goNext)();
            dragX.value = 0;
          }
        });
        return;
      }

      if (toPrev) {
        dragX.value = withTiming(320, { duration: 180 }, (done) => {
          if (done) {
            runOnJS(goPrev)();
            dragX.value = 0;
          }
        });
        return;
      }

      dragX.value = withSpring(0, {
        damping: 18,
        stiffness: 220,
        mass: 0.7,
      });
    });

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dragX.value },
      {
        rotate: `${interpolate(
          dragX.value,
          [-200, 0, 200],
          [-4, 0, 4],
          Extrapolation.CLAMP,
        )}deg`,
      },
    ],
    opacity: interpolate(
      dragX.value,
      [-260, -40, 0, 40, 260],
      [0.2, 1, 1, 1, 0.2],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <View
      style={[styles.item, { height: isLast ? cardH + LAST_LINE_H : rowH }]}
    >
      <View style={styles.row}>
        <View style={styles.timelineCol}>
          <View
            style={[
              styles.bubbleOuter,
              {
                borderColor: item.accent,
                shadowColor: item.accent,
                backgroundColor: cardBg,
              },
            ]}
          >
            <View
              style={[styles.bubbleInner, { backgroundColor: item.accent }]}
            />
          </View>

          <LinearGradient
            colors={[trackColor, trackMid, trackEnd]}
            locations={[0, 0.62, 1]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={[styles.line, { height: lineH }]}
          />
        </View>

        <View
          style={[
            styles.cardCol,
            { paddingLeft: leftInset, paddingRight: rightInset },
          ]}
        >
          {prevSlide ? (
            <PeekFace
              image={isDark ? prevSlide.images.dark : prevSlide.images.light}
              position={prevSlide.images.position}
              fit={prevSlide.images.fit}
              style={styles.stackPeekPrev}
              cardH={cardH}
              cardBg={cardBg}
              isDark={isDark}
            />
          ) : null}
          {nextFarSlide ? (
            <PeekFace
              image={
                isDark ? nextFarSlide.images.dark : nextFarSlide.images.light
              }
              position={nextFarSlide.images.position}
              fit={nextFarSlide.images.fit}
              style={styles.stackPeekNextFar}
              cardH={cardH}
              cardBg={cardBg}
              isDark={isDark}
            />
          ) : null}
          {nextSlide ? (
            <PeekFace
              image={isDark ? nextSlide.images.dark : nextSlide.images.light}
              position={nextSlide.images.position}
              fit={nextSlide.images.fit}
              style={styles.stackPeekNext}
              cardH={cardH}
              cardBg={cardBg}
              isDark={isDark}
            />
          ) : null}

          <GestureDetector gesture={pan}>
            <Animated.View
              style={[
                styles.card,
                frontStyle,
                { height: cardH, backgroundColor: cardBg },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardTopCopy}>
                  <Text style={[styles.time, { color: mutedColor }]}>
                    {item.time}
                  </Text>
                  <Text style={[styles.planTitle, { color: textColor }]}>
                    {item.title}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: item.accent }]}>
                  <Text style={[styles.badgeText, { color: item.badgeText }]}>
                    {item.badge}
                  </Text>
                </View>
              </View>

              {/* WorkoutDayCard placement: athlete right, copy left */}
              <View style={[styles.innerCard, { backgroundColor: innerBg }]}>
                <Image
                  key={isDark ? 'dark' : 'light'}
                  source={slideImage}
                  contentFit={slide.images.fit ?? 'cover'}
                  contentPosition={slide.images.position ?? 'right center'}
                  recyclingKey={`${slide.id}-${isDark ? 'd' : 'l'}`}
                  style={styles.workoutImage}
                />
                <LinearGradient
                  colors={[...workoutGradient]}
                  locations={[0, 0.4, 0.68, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />

                <View style={styles.innerCopy}>
                  <View style={styles.metaRow}>
                    <Dumbbell size={15} color={item.accent} strokeWidth={2.4} />
                    <Text style={[styles.metaText, { color: textColor }]}>
                      {slide.workoutLabel}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Flame size={15} color="#F08A3A" strokeWidth={2.4} />
                    <Text style={[styles.metaText, { color: textColor }]}>
                      {slide.kcal}
                    </Text>
                  </View>
                  <Text style={[styles.desc, { color: mutedColor }]}>
                    {slide.description}
                  </Text>
                  {slides.length > 1 ? (
                    <Text style={[styles.stackHint, { color: mutedColor }]}>
                      Swipe left · {slideIndex + 1}/{slides.length}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Animated.View>
          </GestureDetector>
        </View>
      </View>
    </View>
  );
}

function PeekFace({
  image,
  position,
  fit,
  style,
  cardH,
  cardBg,
  isDark,
}: {
  image: ImageSource;
  position?: ImageContentPosition;
  fit?: ImageContentFit;
  style: object;
  cardH: number;
  cardBg: string;
  isDark: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.stackPeek,
        style,
        { backgroundColor: cardBg, height: cardH },
      ]}
    >
      <Image
        source={image}
        contentFit={fit ?? 'cover'}
        contentPosition={position ?? 'right center'}
        style={styles.peekCover}
      />
      <View
        style={[
          styles.peekDim,
          {
            backgroundColor: isDark
              ? 'rgba(0,0,0,0.35)'
              : 'rgba(255,255,255,0.25)',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    overflow: 'visible',
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    overflow: 'visible',
  },
  timelineCol: {
    width: TIMELINE_W,
    alignItems: 'center',
    paddingTop: BUBBLE_TOP,
    marginRight: 10,
    overflow: 'visible',
    zIndex: 2,
  },
  bubbleOuter: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: 999,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 3,
    zIndex: 3,
  },
  bubbleInner: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  line: {
    width: 2,
    borderRadius: 999,
    overflow: 'hidden',
    zIndex: 1,
  },
  cardCol: {
    flex: 1,
    zIndex: 1,
    overflow: 'visible',
  },
  stackPeek: {
    position: 'absolute',
    top: 0,
    borderRadius: 22,
    overflow: 'hidden',
  },
  stackPeekPrev: {
    left: 0,
    right: SIDE_PEEK * 1.15,
    transform: [{ scaleY: 0.92 }],
    opacity: 0.85,
    zIndex: 1,
  },
  stackPeekNext: {
    left: SIDE_PEEK * 1.15,
    right: 0,
    transform: [{ scaleY: 0.94 }],
    opacity: 0.9,
    zIndex: 1,
  },
  stackPeekNextFar: {
    left: SIDE_PEEK * 1.9,
    right: -SIDE_PEEK * 0.35,
    transform: [{ scaleY: 0.88 }],
    opacity: 0.65,
    zIndex: 0,
  },
  peekCover: {
    ...StyleSheet.absoluteFill,
  },
  peekDim: {
    ...StyleSheet.absoluteFill,
  },
  card: {
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    overflow: 'hidden',
    zIndex: 3,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 10,
  },
  cardTopCopy: {
    flex: 1,
    minWidth: 0,
  },
  time: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
  },
  planTitle: {
    marginTop: 2,
    fontSize: 18,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  innerCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    minHeight: 128,
  },
  /** Same right-bleed as WorkoutDayCard. */
  workoutImage: {
    ...StyleSheet.absoluteFill,
    left: '26%',
  },
  innerCopy: {
    flex: 1,
    maxWidth: '58%',
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 8,
    justifyContent: 'center',
    gap: 6,
    zIndex: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_700Bold',
  },
  desc: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  stackHint: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
});
