import { useCallback, useRef, useState } from 'react';
import {
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';
import {
  GENDER_CAROUSEL_SLIDES,
  type GenderCarouselSlide,
} from '@/src/features/onboarding/data/gender';

type GenderHeroCarouselProps = {
  width: number;
  height: number;
};

/** Light gray wash on peek cards — matches reference left/right sides */
const SIDE_GRAY_OVERLAY = 'rgba(196, 196, 196, 0.62)';

function CarouselCard({
  item,
  width,
  height,
  role,
  onPress,
}: {
  item: GenderCarouselSlide;
  width: number;
  height: number;
  role: 'left' | 'center' | 'right';
  onPress?: () => void;
}) {
  const isCenter = role === 'center';
  const rotate = role === 'left' ? '-14deg' : role === 'right' ? '14deg' : '0deg';
  const scale = isCenter ? 1 : 0.9;

  return (
    <Pressable
      onPress={onPress}
      disabled={isCenter}
      style={{
        width,
        height,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: '#2A2A2A',
        transform: [{ scale }, { rotate }],
      }}
    >
      <Image
        source={item.image}
        contentFit="cover"
        contentPosition="center"
        style={{ width: '100%', height: '100%' }}
        accessibilityLabel={item.accessibilityLabel}
      />

      {/* Reference: light gray occupies left & right peek cards */}
      {!isCenter ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: SIDE_GRAY_OVERLAY,
          }}
        />
      ) : null}

      <LinearGradient
        colors={
          isCenter
            ? ['rgba(0,0,0,0)', 'rgba(0,0,0,0.78)']
            : ['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)']
        }
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '50%',
        }}
      />

      <View className="absolute bottom-5 left-4 right-3 flex-row items-center justify-between">
        <Text
          className="font-bold text-[20px]"
          style={{ color: colors.primary, flexShrink: 1 }}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <View
          className="ml-2 h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.22)' }}
        >
          <ChevronRight size={18} color={colors.white} strokeWidth={2.5} />
        </View>
      </View>
    </Pressable>
  );
}

export function GenderHeroCarousel({ width, height }: GenderHeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(1);
  const touchStartX = useRef(0);

  const centerWidth = Math.round(width * 0.6);
  const sideWidth = Math.round(width * 0.5);
  const centerLeft = Math.round((width - centerWidth) / 2);
  // Tuck side cards under the main image so they sit close on both sides
  const sideOverlap = Math.round(centerWidth * 0.22);
  const leftCardLeft = centerLeft - sideWidth + sideOverlap;
  const rightCardLeft = centerLeft + centerWidth - sideOverlap;

  const slides = GENDER_CAROUSEL_SLIDES;
  const leftIndex = (activeIndex - 1 + slides.length) % slides.length;
  const rightIndex = (activeIndex + 1) % slides.length;

  const goTo = useCallback(
    (index: number) => {
      const next = ((index % slides.length) + slides.length) % slides.length;
      setActiveIndex(next);
    },
    [slides.length],
  );

  const onTouchStart = (event: GestureResponderEvent) => {
    touchStartX.current = event.nativeEvent.pageX;
  };

  const onTouchEnd = (event: GestureResponderEvent) => {
    const delta = event.nativeEvent.pageX - touchStartX.current;
    if (Math.abs(delta) < 40) {
      return;
    }
    if (delta < 0) {
      goTo(activeIndex + 1);
    } else {
      goTo(activeIndex - 1);
    }
  };

  return (
    <View
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      style={{
        width,
        height,
        overflow: 'hidden',
      }}
    >
      {/* Left peek — tucked close under main image */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: leftCardLeft,
          top: Math.round(height * 0.04),
          zIndex: 1,
          opacity: 0.95,
        }}
      >
        <CarouselCard
          item={slides[leftIndex]}
          width={sideWidth}
          height={Math.round(height * 0.92)}
          role="left"
          onPress={() => goTo(leftIndex)}
        />
      </View>

      {/* Right peek — tucked close under main image */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: rightCardLeft,
          top: Math.round(height * 0.04),
          zIndex: 1,
          opacity: 0.95,
        }}
      >
        <CarouselCard
          item={slides[rightIndex]}
          width={sideWidth}
          height={Math.round(height * 0.92)}
          role="right"
          onPress={() => goTo(rightIndex)}
        />
      </View>

      {/* Center hero card */}
      <View
        style={{
          position: 'absolute',
          left: centerLeft,
          top: 0,
          zIndex: 3,
          shadowColor: '#000',
          shadowOpacity: 0.45,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 8,
        }}
      >
        <CarouselCard
          item={slides[activeIndex]}
          width={centerWidth}
          height={height}
          role="center"
        />
      </View>
    </View>
  );
}
