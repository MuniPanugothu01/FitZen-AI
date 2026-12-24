import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  useWindowDimensions,
  View,
} from 'react-native';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { ContinuePillButton } from '@/src/components/onboarding/ContinuePillButton';
import { JourneySlide } from '@/src/components/onboarding/JourneySlide';
import { NextPillButton } from '@/src/components/onboarding/NextPillButton';
import { OnboardingPage } from '@/src/components/onboarding/OnboardingPage';
import { OnboardingProgress } from '@/src/components/onboarding/OnboardingProgress';
import { SkipButton } from '@/src/components/onboarding/SkipButton';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { markIntroCompleted } from '@/src/features/onboarding/data/introStatus';
import { LOGIN_ROUTE } from '@/src/features/auth/utils/launchRoute';
import {
  ONBOARDING_SLIDES,
  type OnboardingSlideData,
} from '@/src/features/onboarding/data/slides';

const BOTTOM_CHROME = 72;

export function OnboardingCarouselScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { introSlideIndex, setIntroSlideIndex } = useOnboarding();
  const listRef = useRef<FlatList<OnboardingSlideData>>(null);
  const initialPage = Math.max(
    0,
    Math.min(introSlideIndex, ONBOARDING_SLIDES.length - 1),
  );
  const pageRef = useRef(initialPage);
  const [page, setPage] = useState(initialPage);
  const hasRestoredRef = useRef(false);

  const frameWidth = Math.min(width, 430);
  const frameHeight =
    width > 500
      ? Math.min(height, Math.round(frameWidth * (844 / 390)))
      : height;
  const topInset = Math.max(insets.top, 14);
  const bottomInset = Math.max(insets.bottom, 20);
  const bottomChromeHeight = BOTTOM_CHROME + bottomInset;
  const isJourney = ONBOARDING_SLIDES[page]?.kind === 'journey';

  const finishOnboarding = useCallback(() => {
    setIntroSlideIndex(pageRef.current);
    void markIntroCompleted();
    safePush(LOGIN_ROUTE);
  }, [setIntroSlideIndex]);

  const syncPage = useCallback(
    (index: number) => {
      const clamped = Math.max(
        0,
        Math.min(index, ONBOARDING_SLIDES.length - 1),
      );
      pageRef.current = clamped;
      setPage(clamped);
      setIntroSlideIndex(clamped);
    },
    [setIntroSlideIndex],
  );

  const goToPage = useCallback(
    (index: number) => {
      const next = Math.max(0, Math.min(index, ONBOARDING_SLIDES.length - 1));
      syncPage(next);
      listRef.current?.scrollToIndex({ index: next, animated: true });
    },
    [syncPage],
  );

  useEffect(() => {
    if (hasRestoredRef.current) {
      return;
    }
    hasRestoredRef.current = true;
    const index = Math.max(
      0,
      Math.min(introSlideIndex, ONBOARDING_SLIDES.length - 1),
    );
    pageRef.current = index;
    setPage(index);
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index, animated: false });
    });
  }, [introSlideIndex]);

  const handleNext = useCallback(() => {
    const current = pageRef.current;
    if (current >= ONBOARDING_SLIDES.length - 1) {
      finishOnboarding();
      return;
    }
    goToPage(current + 1);
  }, [finishOnboarding, goToPage]);

  const handleBack = useCallback(() => {
    const current = pageRef.current;
    if (current <= 0) {
      return;
    }
    goToPage(current - 1);
  }, [goToPage]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / frameWidth);
      if (
        index >= 0 &&
        index < ONBOARDING_SLIDES.length &&
        index !== pageRef.current
      ) {
        syncPage(index);
      }
    },
    [frameWidth, syncPage],
  );

  const onMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const index = Math.round(event.nativeEvent.contentOffset.x / frameWidth);
      if (index >= 0 && index < ONBOARDING_SLIDES.length) {
        syncPage(index);
      }
    },
    [frameWidth, syncPage],
  );

  return (
    <View className="flex-1 items-center justify-center bg-black">
      <StatusBar style="light" />
      <View
        className="overflow-hidden bg-black"
        style={{
          width: frameWidth,
          height: frameHeight,
          borderRadius: width > 500 ? 28 : 0,
        }}
      >
        <FlatList
          ref={listRef}
          data={ONBOARDING_SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          style={{ flex: 1 }}
          initialScrollIndex={Math.max(
            0,
            Math.min(introSlideIndex, ONBOARDING_SLIDES.length - 1),
          )}
          getItemLayout={(_, index) => ({
            length: frameWidth,
            offset: frameWidth * index,
            index,
          })}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={onMomentumScrollEnd}
          onScrollToIndexFailed={({ index }) => {
            requestAnimationFrame(() => {
              listRef.current?.scrollToIndex({ index, animated: false });
            });
          }}
          renderItem={({ item }) => {
            if (item.kind === 'journey') {
              return (
                <JourneySlide
                  width={frameWidth}
                  height={frameHeight}
                  topInset={topInset}
                />
              );
            }

            return (
              <OnboardingPage
                title={item.title}
                description={item.description}
                image={item.image!}
                accessibilityLabel={item.accessibilityLabel}
                contentPosition={item.contentPosition}
                topInset={topInset}
                bottomChromeHeight={bottomChromeHeight}
                width={frameWidth}
                height={frameHeight}
              />
            );
          }}
        />

        <View
          pointerEvents="box-none"
          className="absolute left-0 right-0 flex-row items-center justify-between px-5"
          style={{ top: topInset }}
        >
          <BackButton onPress={handleBack} disabled={page === 0} />
          <SkipButton onPress={finishOnboarding} />
        </View>

        <View
          pointerEvents="box-none"
          className="absolute left-0 right-0 flex-row items-center justify-between px-5"
          style={{ bottom: bottomInset }}
        >
          <OnboardingProgress
            total={ONBOARDING_SLIDES.length}
            activeIndex={page}
          />
          {isJourney ? (
            <ContinuePillButton
              label="Get Started"
              onPress={finishOnboarding}
              showDivider={false}
            />
          ) : (
            <NextPillButton onPress={handleNext} />
          )}
        </View>
      </View>
    </View>
  );
}
