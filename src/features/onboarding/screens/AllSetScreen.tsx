import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { colors } from '@/src/constants/colors';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { FITNESS_GOALS } from '@/src/features/onboarding/data/goals';
import {
  GOAL_SUMMARY,
  SUMMARY_WORKOUTS,
} from '@/src/features/onboarding/data/summaryPlan';
import { toOnboardingPayload } from '@/src/features/onboarding/utils/onboardingPayload';
import { getOnboardingSummaryRows } from '@/src/features/onboarding/utils/onboardingSummary';

/**
 * You're All Set — premium reference layout (image behind text).
 */
export function AllSetScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { answers } = useOnboarding();
  const frameWidth = Math.min(width, 430);
  const selectedGoal = FITNESS_GOALS.find((g) => g.id === answers.fitnessGoal);
  const goal = selectedGoal
    ? {
        ...GOAL_SUMMARY,
        title: selectedGoal.title,
        description: selectedGoal.description,
      }
    : GOAL_SUMMARY;
  const heroHeight = Math.round(frameWidth * 0.38);
  const result = toOnboardingPayload(answers);
  const profileRows = getOnboardingSummaryRows(answers);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/preferences');
  };

  // The payload is sent with PUT /v1/onboarding once the backend exists (Phase 3).
  const goHome = () => {
    if (!result.ok) {
      safePush(result.issues[0].route);
      return;
    }
    router.replace('/(tabs)/home');
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.black }]}>
      <StatusBar style="light" />
      <View
        style={[
          styles.frame,
          {
            maxWidth: frameWidth,
            backgroundColor: colors.black,
            paddingTop: Math.max(insets.top, 12),
          },
        ]}
      >
        <View style={styles.topBar}>
          <BackButton onPress={handleBack} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>You&apos;re All Set!</Text>
          <Text style={styles.subtitle}>
            Here&apos;s what we&apos;ve tailored for you based on your input.
          </Text>

          {/* Goal card — keep image position; soft studio shadow behind figure */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={goal.title}
            onPress={goHome}
            style={[styles.goalCard, { height: heroHeight }]}
          >
            <View pointerEvents="none" style={styles.goalImageWrap}>
              {/* Soft background shadow like Yoga / Cardio */}
              <LinearGradient
                colors={[
                  'rgba(55,55,55,0)',
                  'rgba(70,70,70,0.45)',
                  'rgba(45,45,45,0.22)',
                  'rgba(0,0,0,0)',
                ]}
                locations={[0, 0.35, 0.7, 1]}
                start={{ x: 0.5, y: 0.15 }}
                end={{ x: 0.85, y: 1 }}
                style={styles.goalImageShadow}
              />
              <LinearGradient
                colors={[
                  'rgba(0,0,0,0)',
                  'rgba(90,90,90,0.35)',
                  'rgba(0,0,0,0)',
                ]}
                locations={[0, 0.5, 1]}
                start={{ x: 0.2, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.goalImageShadow}
              />
              <Image
                source={goal.image}
                contentFit="cover"
                contentPosition="right center"
                style={styles.goalImage}
              />
              <LinearGradient
                colors={['rgba(0,0,0,1)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0)']}
                locations={[0, 0.35, 0.7]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </View>
            <View style={styles.goalCopy}>
              <Text style={styles.goalLabel}>{goal.label}</Text>
              <Text style={styles.goalTitle} numberOfLines={1}>
                {goal.title}
              </Text>
              <Text style={styles.goalDescription}>{goal.description}</Text>
            </View>
          </Pressable>

          <Text style={styles.summaryHeading}>Your Profile</Text>
          {!result.ok ? (
            <Text style={styles.missingText}>
              Still missing: {result.issues.map((i) => i.label).join(', ')}. Tap
              Next to complete it.
            </Text>
          ) : null}
          <View style={styles.profileCard}>
            {profileRows.map((row, index) => (
              <View
                key={row.label}
                style={[
                  styles.profileRow,
                  index > 0 && styles.profileRowBorder,
                ]}
              >
                <Text style={styles.profileLabel}>{row.label}</Text>
                <Text style={styles.profileValue}>{row.value}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.summaryHeading}>Summary</Text>
          <Text style={styles.summarySub}>
            We will tailor these workouts to you:
          </Text>

          <ScrollView
            style={styles.summaryScroller}
            contentContainerStyle={styles.summaryList}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            decelerationRate="normal"
            bounces
          >
            {SUMMARY_WORKOUTS.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                onPress={goHome}
                style={styles.summaryCard}
              >
                <Image
                  source={item.image}
                  contentFit="cover"
                  contentPosition="right center"
                  style={styles.summaryImage}
                />
                <LinearGradient
                  colors={[
                    '#141414',
                    'rgba(20,20,20,0.95)',
                    'rgba(20,20,20,0.35)',
                    'rgba(20,20,20,0)',
                  ]}
                  locations={[0, 0.42, 0.68, 1]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.summaryCopy}>
                  <Text style={styles.summaryTitle}>{item.title}</Text>
                  <Text style={styles.summaryDescription}>
                    {item.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 22) },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next"
            onPress={goHome}
            style={({ pressed }) => [
              styles.nextBtn,
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.nextLabel}>Next</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            onPress={goHome}
            hitSlop={12}
            style={({ pressed }) => [
              styles.skipBtn,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={styles.skipLabel}>Skip</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 24,
  },
  title: {
    color: colors.white,
    fontSize: 32,
    lineHeight: 40,
    fontFamily: 'Inter_700Bold',
  },
  subtitle: {
    marginTop: 10,
    color: 'rgba(255,255,255,0.48)',
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_400Regular',
  },
  goalCard: {
    marginTop: 28,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.primary,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  goalImageWrap: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: '64%',
    height: '100%',
  },
  goalImageShadow: {
    ...StyleSheet.absoluteFill,
  },
  goalImage: {
    width: '100%',
    height: '100%',
  },
  goalCopy: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    paddingVertical: 14,
    paddingLeft: 18,
    paddingRight: '36%',
    zIndex: 2,
  },
  goalLabel: {
    color: colors.white,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  goalTitle: {
    marginTop: 4,
    color: colors.white,
    fontSize: 20,
    lineHeight: 24,
    fontFamily: 'Inter_700Bold',
  },
  goalDescription: {
    marginTop: 4,
    color: 'rgba(255,255,255,0.58)',
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Inter_400Regular',
  },
  missingText: {
    marginTop: 8,
    color: '#FF8A80',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_400Regular',
  },
  profileCard: {
    marginTop: 14,
    borderRadius: 20,
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 16,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
  },
  profileRowBorder: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  profileLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  profileValue: {
    flex: 1,
    textAlign: 'right',
    color: colors.white,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  summaryHeading: {
    marginTop: 32,
    color: colors.white,
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
  },
  summarySub: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.48)',
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_400Regular',
  },
  summaryScroller: {
    marginTop: 16,
    maxHeight: 420,
  },
  summaryList: {
    gap: 14,
    paddingBottom: 8,
  },
  summaryCard: {
    height: 124,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#141414',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  summaryImage: {
    ...StyleSheet.absoluteFill,
    left: '28%',
  },
  summaryCopy: {
    flex: 1,
    justifyContent: 'center',
    maxWidth: '62%',
    paddingVertical: 18,
    paddingLeft: 18,
    paddingRight: 10,
    zIndex: 2,
  },
  summaryTitle: {
    color: colors.white,
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
  },
  summaryDescription: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  nextBtn: {
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextLabel: {
    color: colors.primaryForeground,
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
  },
  skipBtn: {
    marginTop: 18,
    alignItems: 'center',
    paddingVertical: 4,
  },
  skipLabel: {
    color: colors.primary,
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
});
