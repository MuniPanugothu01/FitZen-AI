import { useRef, useState, type ComponentRef } from 'react';
import {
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
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { AUTH_NAVY } from '@/src/features/auth/components/AuthFormShell';

const OTP_LENGTH = 4;

/**
 * OTP verification — lime glow background, illustration, 4-digit code.
 */
export function OtpVerificationScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const artSize = Math.min(width * 0.72, 300);
  const { email } = useLocalSearchParams<{ email?: string }>();
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(auth)/forgot-password');
  };

  const verify = (code: string) => {
    if (code.length < OTP_LENGTH) {
      setError(`Please enter the ${OTP_LENGTH}-digit code.`);
      return;
    }
    setError(null);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/(tabs)/home');
  };

  const setDigit = (index: number, raw: string) => {
    const clean = raw.replace(/[^0-9]/g, '');
    if (error) setError(null);

    if (clean.length > 1) {
      const next = [...digits];
      clean
        .slice(0, OTP_LENGTH - index)
        .split('')
        .forEach((d, i) => {
          next[index + i] = d;
        });
      setDigits(next);
      const last = Math.min(index + clean.length, OTP_LENGTH - 1);
      inputs.current[last]?.focus();
      if (next.every(Boolean)) verify(next.join(''));
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < OTP_LENGTH - 1) inputs.current[index + 1]?.focus();
    if (next.every(Boolean)) verify(next.join(''));
  };

  const submit = () => verify(digits.join(''));

  const onKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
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

          <Text style={styles.title}>OTP Verification</Text>
          <Text style={styles.subtitle}>
            Enter the {OTP_LENGTH}-digit verification code we sent to your inbox
            to confirm it&apos;s really you.
          </Text>

          <Image
            source={require('../../../../assets/images/auth/otp-verification.png')}
            contentFit="contain"
            style={[styles.art, { width: artSize, height: artSize }]}
          />

          <Text style={styles.info}>
            We will send you a one time password to this email address.
          </Text>
          <Text style={styles.email}>( {email || 'your email'} )</Text>

          <View style={styles.otpRow}>
            {digits.map((digit, index) => (
              <TextInput
                key={index}
                ref={(el) => {
                  inputs.current[index] = el;
                }}
                value={digit}
                onChangeText={(v) => setDigit(index, v)}
                onKeyPress={(e) => onKeyPress(index, e.nativeEvent.key)}
                onFocus={() => setFocusedIndex(index)}
                onBlur={() => setFocusedIndex(null)}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete={index === 0 ? 'sms-otp' : 'off'}
                maxLength={index === 0 ? OTP_LENGTH : 1}
                selectTextOnFocus
                accessibilityLabel={`Digit ${index + 1}`}
                style={[
                  styles.otpBox,
                  {
                    borderColor:
                      focusedIndex === index
                        ? '#4A4F86'
                        : digit
                          ? AUTH_NAVY
                          : '#C9CBD8',
                  },
                ]}
              />
            ))}
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Submit"
            onPress={submit}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Submit</Text>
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
    marginTop: 12,
    marginBottom: 12,
  },
  info: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
    color: AUTH_NAVY,
  },
  email: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
    color: AUTH_NAVY,
  },
  otpRow: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
  },
  otpBox: {
    width: 54,
    height: 54,
    borderRadius: 8,
    borderWidth: 1.2,
    backgroundColor: '#FFFFFF',
    textAlign: 'center',
    fontSize: 20,
    fontFamily: 'Inter_600SemiBold',
    color: AUTH_NAVY,
  },
  error: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
    color: '#E5484D',
  },
  button: {
    marginTop: 30,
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
