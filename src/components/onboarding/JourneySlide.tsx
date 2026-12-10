import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { JourneyMetricCallout } from '@/src/components/onboarding/JourneyMetricCallout';
import { APP_NAME } from '@/src/constants/app';
import { colors } from '@/src/constants/colors';

const HERO = require('@/assets/images/journey/runner-hero.jpg');

type JourneySlideProps = {
  width: number;
  height: number;
  topInset: number;
};

/**
 * Third intro slide — full-bleed hero, chest callout on the right.
 */
export function JourneySlide({ width, height, topInset }: JourneySlideProps) {
  return (
    <View style={{ width, height, backgroundColor: colors.black }}>
      <Image
        source={HERO}
        contentFit="cover"
        contentPosition={{ top: '12%', left: '50%' }}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }}
        accessibilityLabel="Athlete running toward camera"
      />

      {/* Soft fades only — no solid black bars */}
      <LinearGradient
        colors={[
          'rgba(0,0,0,0.25)',
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0.55)',
        ]}
        locations={[0, 0.18, 0.62, 1]}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }}
      />

      <View
        className="absolute left-0 right-0 px-8"
        style={{ top: topInset + 44 }}
      >
        <Text className="text-center font-bold text-[28px] leading-[36px]">
          <Text style={{ color: colors.white }}>Start your journey{'\n'}with </Text>
          <Text
            style={{
              color: colors.primary,
              fontStyle: 'italic',
              fontFamily: 'Inter_700Bold',
            }}
          >
            {APP_NAME}
          </Text>
        </Text>
      </View>

      {/* Chest mark + Avg bubble fully on the RIGHT */}
      <JourneyMetricCallout
        label="Avg. 195 bpm"
        side="right"
        anchorX={60}
        anchorY={33}
        bubbleX={72}
        bubbleY={24}
        containerWidth={width}
        containerHeight={height}
      />
      <JourneyMetricCallout
        label="2 hours"
        side="left"
        anchorX={42}
        anchorY={50}
        bubbleX={4}
        bubbleY={46}
        containerWidth={width}
        containerHeight={height}
      />
      <JourneyMetricCallout
        label="600 cals burn"
        side="left"
        anchorX={48}
        anchorY={70}
        bubbleX={4}
        bubbleY={66}
        containerWidth={width}
        containerHeight={height}
      />
    </View>
  );
}
