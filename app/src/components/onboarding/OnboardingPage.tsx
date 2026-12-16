import { Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

type OnboardingPageProps = {
  title: string;
  description: string;
  image: ImageSource;
  accessibilityLabel: string;
  contentPosition?: { left?: string; top?: string };
  topInset: number;
  bottomChromeHeight: number;
  width: number;
  height: number;
};

export function OnboardingPage({
  title,
  description,
  image,
  accessibilityLabel,
  contentPosition = { left: '50%', top: '50%' },
  topInset,
  bottomChromeHeight,
  width,
  height,
}: OnboardingPageProps) {
  return (
    <View style={{ width, height, backgroundColor: '#000000' }}>
      {/* Full-bleed photo — no black band at top or bottom */}
      <Image
        source={image}
        accessibilityLabel={accessibilityLabel}
        contentFit="cover"
        contentPosition={contentPosition}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }}
      />

      {/* Light bottom fade only for title readability (rgba — not "transparent") */}
      <LinearGradient
        colors={[
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0)',
          'rgba(0,0,0,0.28)',
          'rgba(0,0,0,0.62)',
        ]}
        locations={[0, 0.48, 0.72, 1]}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }}
      />

      <View style={{ flex: 1, paddingTop: topInset + 44 }}>
        <View className="flex-1" />
        <View className="px-5" style={{ paddingBottom: bottomChromeHeight }}>
          <View style={{ paddingRight: 72 }}>
            <Text className="font-bold text-[32px] leading-[38px] text-white">
              {title}
            </Text>
            <Text className="mt-2.5 font-sans text-[15px] leading-[22px] text-white/85">
              {description}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
