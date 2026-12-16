import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { EmailSchema } from '@fitzen/contracts';
import { safePush } from '@/src/utils/safeNavigation';
import {
  AUTH_MUTED,
  AUTH_NAVY,
} from '@/src/features/auth/components/AuthFormShell';
import { authApi } from '@/src/lib/api/authApi';
import { describeApiError } from '@/src/lib/api/errors';

const ILLUSTRATION_RATIO = 897 / 631;

/**
 * Forgot password — lime glow background, illustration, email + Send OTP.
 */
export function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const artW = width - 48;
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/sign-in');
  };

  const sendOtp = async () => {
    if (sending) return;
    const parsed = EmailSchema.safeParse(email);
    if (!parsed.success) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    setSending(true);
    try {
      // Same response whether or not the account exists.
      await authApi.forgotPassword(parsed.data);
      safePush({
        pathname: '/(auth)/verify-otp',
        params: { email: parsed.data, mode: 'reset_password' },
      });
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={['#D2EE7A', '#E8F7BE', '#FFFFFF']}
        locations={[0, 0.3, 0.55]}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[
          styles.circle,
          { width: width * 0.9, height: width * 0.9, right: -width * 0.22 },
        ]}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + 8,
              paddingBottom: Math.max(insets.bottom, 20) + 16,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={goBack}
            style={styles.backBtn}
          >
            <ChevronLeft size={20} color={AUTH_NAVY} strokeWidth={2.2} />
          </Pressable>

          <Text style={styles.title}>Forgot Password</Text>
          <Text style={styles.subtitle}>
            Don&apos;t worry, it happens. Enter the email linked to your account
            and we&apos;ll send you a one-time code to reset your password.
          </Text>

          <Image
            source={require('../../../../assets/images/auth/forgot-password.png')}
            contentFit="contain"
            style={[
              styles.art,
              { width: artW, height: artW / ILLUSTRATION_RATIO },
            ]}
          />

          <Text style={styles.label}>Enter Your Email Address</Text>
          <TextInput
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (error) setError(null);
            }}
            placeholder="example123@gmail.com"
            placeholderTextColor={AUTH_MUTED}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={sendOtp}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[
              styles.input,
              { borderColor: focused ? '#4A4F86' : '#D5D7E2' },
            ]}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send OTP"
            accessibilityState={{ busy: sending, disabled: sending }}
            disabled={sending}
            onPress={sendOtp}
            style={styles.button}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Send OTP</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  circle: {
    position: 'absolute',
    top: -120,
    borderRadius: 9999,
    backgroundColor: 'rgba(198,230,90,0.45)',
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: 'rgba(27,31,74,0.12)',
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: 'Inter_700Bold',
    color: AUTH_NAVY,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: 'Inter_400Regular',
    color: '#3E425F',
  },
  art: {
    alignSelf: 'center',
    marginTop: 20,
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
    color: AUTH_NAVY,
  },
  input: {
    marginTop: 10,
    height: 50,
    borderRadius: 10,
    borderWidth: 1.2,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: AUTH_NAVY,
    backgroundColor: '#FFFFFF',
  },
  error: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
    color: '#E5484D',
  },
  button: {
    marginTop: 28,
    height: 54,
    borderRadius: 12,
    backgroundColor: AUTH_NAVY,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: AUTH_NAVY,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  buttonText: {
    fontSize: 16,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
});
