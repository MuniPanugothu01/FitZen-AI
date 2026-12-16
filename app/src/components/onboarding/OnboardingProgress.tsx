import { View } from 'react-native';

type OnboardingProgressProps = {
  total?: number;
  activeIndex?: number;
};

/**
 * Intro carousel progress — active white pill + inactive dots.
 */
export function OnboardingProgress({
  total = 3,
  activeIndex = 0,
}: OnboardingProgressProps) {
  return (
    <View className="flex-row items-center gap-1.5">
      {Array.from({ length: total }).map((_, index) => {
        const isActive = index === activeIndex;
        return (
          <View
            key={`dot-${index}`}
            className="h-1 rounded-full"
            style={{
              width: isActive ? 22 : 14,
              backgroundColor: isActive
                ? '#FFFFFF'
                : 'rgba(255,255,255,0.35)',
            }}
          />
        );
      })}
    </View>
  );
}
