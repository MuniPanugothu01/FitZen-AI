import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { colors } from '@/src/constants/colors';

type OnboardingStepLayoutProps = {
  title: string;
  subtitle: string;
  onBack: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  /** Shown above the Next button, e.g. a validation message. */
  footerNote?: string | null;
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Shared dark onboarding step — back button, title, scrollable body, Next.
 * Matches WorkoutFrequencyScreen / ActivitiesScreen.
 */
export function OnboardingStepLayout({
  title,
  subtitle,
  onBack,
  onNext,
  nextDisabled = false,
  footerNote,
  contentContainerStyle,
  children,
}: OnboardingStepLayoutProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const frameWidth = Math.min(width, 430);

  return (
    <View
      className="flex-1 items-center"
      style={{ backgroundColor: colors.black }}
    >
      <StatusBar style="light" />
      <View
        className="flex-1 w-full"
        style={{
          maxWidth: frameWidth,
          backgroundColor: colors.black,
          paddingTop: Math.max(insets.top, 12),
        }}
      >
        <View className="px-5 pt-2 pb-1">
          <BackButton onPress={onBack} />
        </View>

        <View className="px-6 pt-6">
          <Text
            className="font-bold text-[28px] leading-9"
            style={{ color: colors.white }}
          >
            {title}
          </Text>
          <Text
            className="mt-3 font-sans text-[15px] leading-5"
            style={{ color: 'rgba(255,255,255,0.45)' }}
          >
            {subtitle}
          </Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={[
            {
              paddingHorizontal: 24,
              paddingTop: 28,
              paddingBottom: 20,
              gap: 14,
            },
            contentContainerStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        <View
          className="px-6 pt-2"
          style={{ paddingBottom: Math.max(insets.bottom, 22) }}
        >
          {footerNote ? (
            <Text
              className="mb-3 font-sans text-[13px] leading-[18px]"
              style={{ color: '#FF8A80' }}
            >
              {footerNote}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next"
            accessibilityState={{ disabled: nextDisabled }}
            disabled={nextDisabled}
            onPress={onNext}
            className="h-[56px] items-center justify-center rounded-2xl active:opacity-90"
            style={{
              backgroundColor: colors.primary,
              opacity: nextDisabled ? 0.4 : 1,
            }}
          >
            <Text
              className="font-bold text-[17px]"
              style={{ color: colors.primaryForeground }}
            >
              Next
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
