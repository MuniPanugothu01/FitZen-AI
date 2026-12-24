import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { APP_NAME } from '@/src/constants/app';

const TEAL = '#006A5C';
const INK = '#1C1C1C';
const MUTED = '#5C6563';

export type LegalSection = { heading: string; body: string };

/**
 * Readable legal page used by Terms of Service and Privacy Policy.
 */
export function LegalDocumentScreen({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/login'))}
          style={styles.back}
        >
          <ChevronLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.back} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.kicker}>{APP_NAME}</Text>
        <Text style={styles.updated}>Last updated {updated}</Text>
        <Text style={styles.intro}>{intro}</Text>
        {sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: '1. Using FitZen AI',
    body: 'FitZen AI helps you plan workouts, track nutrition, and follow personal wellness goals. By creating an account or using the app, you agree to these Terms. If you do not agree, please do not use the service.',
  },
  {
    heading: '2. Your account',
    body: 'You must provide accurate details and keep your sign-in method secure. You are responsible for activity on your account. Tell us promptly if you think someone else has used it. We may suspend an account that is used for fraud, abuse, or to harm other people.',
  },
  {
    heading: '3. Health information',
    body: 'FitZen AI is a fitness and wellness tool, not a medical service. Plans, estimates, and coach messages are general guidance. They are not a diagnosis or a substitute for advice from a qualified clinician. Stop exercising and seek medical help if you feel pain, dizziness, or chest discomfort.',
  },
  {
    heading: '4. Acceptable use',
    body: 'Do not misuse the app, attempt to access another person’s data, reverse engineer the service, or upload unlawful or harmful content. You may use FitZen AI only for your own personal, non-commercial wellness tracking unless we agree otherwise in writing.',
  },
  {
    heading: '5. Subscriptions and purchases',
    body: 'Some features may later require payment. If that happens, the price, renewal, and cancellation rules will be shown before you buy. Until then, core account features described in the app are provided as offered.',
  },
  {
    heading: '6. Intellectual property',
    body: 'The FitZen AI name, design, and software belong to us or our licensors. You keep ownership of the content you add, such as meal notes and progress photos, and you give us permission to store and process that content so the app can work.',
  },
  {
    heading: '7. Ending access',
    body: 'You may stop using FitZen AI and ask us to delete your account. We may stop or change features with reasonable notice when we need to protect users, follow the law, or keep the service reliable.',
  },
  {
    heading: '8. Contact',
    body: 'Questions about these Terms can be sent to support@fitzen.ai.',
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: '1. What we collect',
    body: 'We collect the details you give us to run your account: name, email or phone number, and the fitness profile you complete during onboarding, such as goals, height, weight, activity, diet, and health notes you choose to share. We also store workouts, meals, and progress you log.',
  },
  {
    heading: '2. How we use it',
    body: 'We use this information to create your account, personalize plans, show your progress, send verification codes, keep the service secure, and respond to support requests. We do not sell your personal information.',
  },
  {
    heading: '3. Health and wellness data',
    body: 'Fitness and health details are sensitive. We use them only to provide the features you ask for. You can skip optional health questions where the app allows it. Do not enter information you are not comfortable storing.',
  },
  {
    heading: '4. Sharing',
    body: 'We share data with service providers who help us host the app, send email or verification messages, and store media you upload. They may use the data only to provide those services. We may also disclose information if the law requires it or to protect users.',
  },
  {
    heading: '5. Retention and deletion',
    body: 'We keep account data while your account is active and for a limited period afterward if we need it for security, disputes, or legal duties. You can ask us to correct or delete your personal data by contacting support.',
  },
  {
    heading: '6. Security',
    body: 'We use access controls, hashed credentials, and encrypted connections where the platform supports them. No app can promise perfect security, so please protect your phone and sign-in codes.',
  },
  {
    heading: '7. Your choices',
    body: 'You can update profile details in the app, sign out, and request a copy or deletion of your data. Marketing messages, if we send them, will include a way to opt out.',
  },
  {
    heading: '8. Children',
    body: 'FitZen AI is not directed at children under 16. If you believe a child has created an account, contact us and we will delete it.',
  },
  {
    heading: '9. Contact',
    body: 'Privacy questions can be sent to support@fitzen.ai.',
  },
];

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    backgroundColor: TEAL,
    paddingHorizontal: 12,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  content: { paddingHorizontal: 22, paddingTop: 22 },
  kicker: { color: TEAL, fontSize: 13, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.4 },
  updated: { marginTop: 6, color: MUTED, fontSize: 13, fontFamily: 'Inter_400Regular' },
  intro: {
    marginTop: 14,
    color: INK,
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'Inter_400Regular',
  },
  section: { marginTop: 22 },
  heading: { color: INK, fontSize: 16, lineHeight: 22, fontFamily: 'Inter_700Bold' },
  body: {
    marginTop: 8,
    color: '#3D4543',
    fontSize: 15,
    lineHeight: 23,
    fontFamily: 'Inter_400Regular',
  },
});
