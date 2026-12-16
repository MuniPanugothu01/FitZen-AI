import { Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { ContinuePillButton } from '@/src/components/onboarding/ContinuePillButton';
import { MeasurementRuler } from '@/src/components/onboarding/MeasurementRuler';
import { StepProgressBar } from '@/src/components/onboarding/StepProgressBar';
import { UnitToggle } from '@/src/components/onboarding/UnitToggle';
import { colors } from '@/src/constants/colors';

const BODY = require('@/assets/images/measurement/body-silhouette.png');

type MeasurementScreenLayoutProps = {
  step: number;
  totalSteps?: number;
  titleLead: string;
  titleAccent: string;
  unitOptions: [string, string];
  unit: string;
  onUnitChange: (unit: string) => void;
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  stepSize?: number;
  majorEvery?: number;
  unitLabel: string;
  onBack: () => void;
  onContinue: () => void;
  errorText?: string | null;
};

/**
 * Height / Weight / Target Weight — dark premium theme (matches Gender/Birthday).
 */
export function MeasurementScreenLayout({
  step,
  totalSteps = 10,
  titleLead,
  titleAccent,
  unitOptions,
  unit,
  onUnitChange,
  value,
  onValueChange,
  min,
  max,
  stepSize = 0.5,
  majorEvery = 10,
  unitLabel,
  onBack,
  onContinue,
  errorText,
}: MeasurementScreenLayoutProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const frameWidth = Math.min(width, 430);
  const frameHeight =
    width > 500
      ? Math.min(height, Math.round(frameWidth * (844 / 390)))
      : height;

  const topPad = Math.max(insets.top, 10);
  const bottomPad = Math.max(insets.bottom, 14);
  const heroHeight = Math.round(frameHeight * 0.34);
  const displayValue = value.toFixed(1);

  return (
    <View
      className="flex-1 items-center"
      style={{ backgroundColor: colors.black }}
    >
      <StatusBar style="light" />
      <View
        className="flex-1 w-full overflow-hidden"
        style={{
          maxWidth: frameWidth,
          height: frameHeight,
          backgroundColor: colors.black,
          paddingTop: topPad,
          paddingBottom: bottomPad,
          borderRadius: width > 500 ? 28 : 0,
        }}
      >
        <View className="px-6">
          <StepProgressBar current={step} total={totalSteps} />
        </View>

        <View
          className="relative px-6"
          style={{
            marginTop: 28,
            height: heroHeight,
          }}
        >
          <View style={{ maxWidth: '55%', zIndex: 2, paddingTop: 8 }}>
            <Text
              className="font-bold text-[26px] leading-8"
              style={{ color: colors.white }}
            >
              {titleLead}
            </Text>
            <Text
              className="mt-1 font-bold text-[44px] leading-[50px]"
              style={{ color: colors.primary }}
            >
              {titleAccent}
            </Text>
          </View>

          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              right: -6,
              top: -8,
              bottom: -24,
              width: frameWidth * 0.56,
              zIndex: 1,
            }}
          >
            <Image
              source={BODY}
              contentFit="contain"
              contentPosition="bottom center"
              style={{
                width: '100%',
                height: '100%',
                opacity: 0.88,
              }}
              accessibilityLabel="Body silhouette"
            />
            {/* Soft edge fades so the cutout blends into the black shell */}
            <LinearGradient
              colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 0.35, y: 0.5 }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: '42%',
              }}
            />
            <LinearGradient
              colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.75)', 'rgba(0,0,0,1)']}
              locations={[0.45, 0.78, 1]}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: '38%',
              }}
            />
          </View>
        </View>

        <View className="flex-1" style={{ minHeight: 12 }} />

        <View style={{ marginBottom: 14 }}>
          <UnitToggle
            options={unitOptions}
            value={unit}
            onChange={onUnitChange}
          />
        </View>

        <MeasurementRuler
          min={min}
          max={max}
          step={stepSize}
          value={value}
          onChange={onValueChange}
          majorEvery={majorEvery}
          width={frameWidth}
        />

        <View className="mt-4 flex-row items-end justify-center">
          <Text
            className="font-bold text-[42px] leading-[48px]"
            style={{ color: colors.white }}
          >
            {displayValue}
          </Text>
          <Text
            className="mb-1.5 ml-1.5 font-semibold text-[17px]"
            style={{ color: 'rgba(255,255,255,0.7)' }}
          >
            {unitLabel}
          </Text>
        </View>

        {errorText ? (
          <Text
            className="mt-2 px-8 text-center font-sans text-[13px] leading-[18px]"
            style={{ color: '#FF8A80' }}
          >
            {errorText}
          </Text>
        ) : null}

        <View className="flex-1" />

        <View className="flex-row items-center justify-between gap-3 px-6">
          <BackButton onPress={onBack} />
          <ContinuePillButton onPress={onContinue} />
        </View>
      </View>
    </View>
  );
}
