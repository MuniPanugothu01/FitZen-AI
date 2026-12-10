import type { ReactNode } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_NAME } from '@/src/constants/app';
import {
  AppleIcon,
  FacebookIcon,
  GoogleIcon,
} from '@/src/features/auth/components/SocialIcons';
import { safePush } from '@/src/utils/safeNavigation';

const NAVY = '#1B1F4A';
const NAVY_SOFT = '#4A4F86';
const LIME = '#C6E65A';
const LIME_DEEP = '#93B81C';

/**
 * Returning-user welcome — sign in / sign up on the lime-glow auth background.
 */
export function LoginWelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const buttonW = Math.min(width * 0.72, 300);

  const comingSoon = (provider: string) =>
    Alert.alert(provider, `${provider} sign-in will be available soon.`);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={[LIME, '#E3F4A6', '#F7FCEB', '#FFFFFF']}
        locations={[0, 0.28, 0.5, 0.7]}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[
          styles.circleLarge,
          { width: width * 1.05, height: width * 1.05, right: -width * 0.38 },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.circleSmall,
          { width: width * 0.62, height: width * 0.62, left: -width * 0.24 },
        ]}
      />

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + 24,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
      >
        <View style={styles.topSpacer} />

        <View style={styles.brandRow}>
          <Image
            source={require('../../../../assets/images/auth/bicep.png')}
            tintColor={NAVY}
            contentFit="contain"
            style={styles.bicep}
          />
          <Text style={styles.brandText}>{APP_NAME}</Text>
          <Image
            source={require('../../../../assets/images/auth/bicep-right.png')}
            tintColor={NAVY}
            contentFit="contain"
            style={styles.bicep}
          />
        </View>

        <Text style={styles.title}>
          WELCOME BACK,{'\n'}WARRIOR<Text style={styles.titleDot}>.</Text>
        </Text>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            onPress={() => safePush('/(auth)/sign-in')}
            style={[styles.signInWrap, { width: buttonW }]}
          >
            <LinearGradient
              colors={[NAVY_SOFT, '#2A2E62', NAVY]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[StyleSheet.absoluteFill, styles.signInFill]}
            >
              <Text style={styles.signInText}>SIGN IN</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign up"
            onPress={() => safePush('/(auth)/sign-up')}
            style={[styles.signUp, { width: buttonW }]}
          >
            <Text style={styles.signUpText}>SIGN UP</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Forgot password"
          hitSlop={10}
          onPress={() => safePush('/(auth)/forgot-password')}
          style={styles.forgot}
        >
          <Text style={styles.forgotText}>FORGOT PASSWORD?</Text>
        </Pressable>

        <View style={styles.socialRow}>
          <SocialButton
            label="Continue with Facebook"
            onPress={() => comingSoon('Facebook')}
          >
            <FacebookIcon size={26} />
          </SocialButton>
          <SocialButton
            label="Continue with Google"
            onPress={() => comingSoon('Google')}
          >
            <GoogleIcon size={24} />
          </SocialButton>
          <SocialButton
            label="Continue with Apple"
            onPress={() => comingSoon('Apple')}
          >
            <AppleIcon size={24} />
          </SocialButton>
        </View>

        <View style={styles.bottomSpacer} />
      </View>
    </View>
  );
}

function SocialButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.socialBtn}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  circleLarge: {
    position: 'absolute',
    top: -140,
    borderRadius: 9999,
    backgroundColor: 'rgba(214,240,120,0.55)',
  },
  circleSmall: {
    position: 'absolute',
    top: 60,
    borderRadius: 9999,
    backgroundColor: 'rgba(198,230,90,0.35)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  topSpacer: {
    flex: 0.9,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bicep: {
    width: 40,
    height: 40,
  },
  brandText: {
    fontSize: 24,
    lineHeight: 30,
    fontFamily: 'Inter_600SemiBold',
    color: NAVY,
  },
  title: {
    marginTop: 52,
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 36,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 0.4,
    color: NAVY,
  },
  titleDot: {
    color: LIME_DEEP,
  },
  actions: {
    marginTop: 52,
    alignItems: 'center',
    gap: 18,
  },
  signInWrap: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#A9ADDA',
    overflow: 'hidden',
    shadowColor: NAVY,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  signInFill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.2,
    color: '#FFFFFF',
  },
  signUp: {
    height: 52,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: '#D9DBEE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NAVY,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  signUpText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.2,
    color: NAVY,
  },
  forgot: {
    marginTop: 40,
  },
  forgotText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.8,
    color: NAVY_SOFT,
  },
  socialRow: {
    marginTop: 32,
    flexDirection: 'row',
    gap: 20,
  },
  socialBtn: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E7F0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NAVY,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  bottomSpacer: {
    flex: 1.1,
  },
});
