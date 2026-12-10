import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActivityChip } from '@/src/components/onboarding/ActivityChip';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { colors } from '@/src/constants/colors';
import { ACTIVITY_OPTIONS } from '@/src/features/onboarding/data/activities';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';

/**
 * Activities multi-select — after diet, matches lime-chip reference.
 */
export function ActivitiesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { answers, toggleActivity } = useOnboarding();

  const frameWidth = Math.min(width, 430);
  const selected = new Set(answers.activities);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/session-duration');
  };

  const [showHint, setShowHint] = useState(false);

  // At least one activity is required to build the plan.
  const goNext = () => {
    if (answers.activities.length === 0) {
      setShowHint(true);
      return;
    }
    safePush('/(onboarding)/diet');
  };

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
          <BackButton onPress={handleBack} />
        </View>

        <View className="px-6 pt-6">
          <Text
            className="font-bold text-[28px] leading-9"
            style={{ color: colors.white }}
          >
            What types of activities do you enjoy? 🏋️
          </Text>
          <Text
            className="mt-3 font-sans text-[15px] leading-5"
            style={{ color: 'rgba(255,255,255,0.45)' }}
          >
            Select all that apply.
          </Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 10,
            paddingHorizontal: 20,
            paddingTop: 28,
            paddingBottom: 20,
            alignContent: 'flex-start',
          }}
          showsVerticalScrollIndicator={false}
        >
          {ACTIVITY_OPTIONS.map((option) => (
            <ActivityChip
              key={option.id}
              label={option.label}
              Icon={option.Icon}
              selected={selected.has(option.id)}
              onPress={() => {
                toggleActivity(option.id);
                setShowHint(false);
              }}
            />
          ))}
        </ScrollView>

        <View
          className="px-6 pt-2"
          style={{ paddingBottom: Math.max(insets.bottom, 22) }}
        >
          {showHint ? (
            <Text
              className="mb-3 text-center font-sans text-[13px] leading-[18px]"
              style={{ color: '#FF8A80' }}
            >
              Pick at least one activity (choose Other if none fit).
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next"
            onPress={goNext}
            className="h-[56px] items-center justify-center rounded-2xl active:opacity-90"
            style={{ backgroundColor: colors.primary }}
          >
            <Text
              className="font-bold text-[17px]"
              style={{ color: colors.primaryForeground }}
            >
              Next
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            onPress={goNext}
            hitSlop={12}
            className="mt-5 items-center py-1 active:opacity-70"
          >
            <Text
              className="font-semibold text-[16px]"
              style={{ color: colors.primary }}
            >
              Skip
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
