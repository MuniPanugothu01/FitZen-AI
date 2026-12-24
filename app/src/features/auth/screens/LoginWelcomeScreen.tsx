import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import { OTP_LENGTH, type AuthSessionResponse } from '@fitzen/contracts';
import { IndiaFlagIcon, OrSocialConnectors } from '@/src/features/auth/components/AuthDecor';
import { AppleIcon, GoogleIcon } from '@/src/features/auth/components/SocialIcons';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { clearGuestBrowse } from '@/src/features/auth/data/guestBrowse';
import { resolvePostLoginRoute } from '@/src/features/auth/utils/postAuthRoute';
import { authApi } from '@/src/lib/api/authApi';
import { profileApi } from '@/src/lib/api/profileApi';
import { ApiError, describeApiError } from '@/src/lib/api/errors';
import { requestGoogleIdToken } from '@/src/features/auth/utils/googleSignIn';
import { isCompletePhone, nationalDigits, toE164 } from '@/src/features/auth/utils/phone';
import { safePush } from '@/src/utils/safeNavigation';

const GREEN = '#00C853';
const GREEN_LIP = '#009624';
const INK = '#2A2A2A';
const MUTED = '#9A9A9A';
const LINE = '#E6E6E6';
const BTN_OFF = '#EFEFEF';
const BTN_OFF_TEXT = '#C4C4C4';
const DIAL = '+91';
const RESEND_SEC = 30;
const SLIDE_MS = 5000;
const FADE_MS = 1100;

const GYM_SLIDES = [
  require('../../../../assets/images/workout/hero-biceps.jpg'),
  require('../../../../assets/images/stats/gallery/deadlift.jpg'),
  require('../../../../assets/images/stats/gallery/squat.jpg'),
  require('../../../../assets/images/stats/gallery/pullup.jpg'),
  require('../../../../assets/images/workout/hero-biceps-wide.jpg'),
];

type Mode = 'phone' | 'phoneOtp';

/**
 * Sign-in: rotating gym photos, draggable white sheet, phone OTP then verify.
 */
export function LoginWelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { completeSignIn } = useAuth();
  const { refresh } = useProfile();
  const [sheetHidden, setSheetHidden] = useState(false);
  const [mode, setMode] = useState<Mode>('phone');
  const [slide, setSlide] = useState(0);
  const [nextSlide, setNextSlide] = useState(1);
  const [kbHeight, setKbHeight] = useState(0);
  const translateY = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const fade = useSharedValue(0);
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState(true);
  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const inputs = useRef<(ComponentRef<typeof TextInput> | null)[]>([]);
  const verifying = useRef(false);
  const autoSentFor = useRef('');

  const e164 = toE164(DIAL, phone);
  const phoneReady = isCompletePhone(DIAL, phone);
  const otpReady = digits.every(Boolean);

  useEffect(() => {
    clearGuestBrowse();
  }, []);

  const finishCrossfade = () => {
    setSlide((s) => (s + 1) % GYM_SLIDES.length);
    setNextSlide((s) => (s + 1) % GYM_SLIDES.length);
    fade.value = 0;
  };

  useEffect(() => {
    const timer = setInterval(() => {
      fade.value = withTiming(1, { duration: FADE_MS }, (done) => {
        if (done) runOnJS(finishCrossfade)();
      });
    }, SLIDE_MS);
    return () => clearInterval(timer);
    // ponytail: interval owns the carousel; fade is a stable shared value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => setKbHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvt, () => setKbHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (mode !== 'phoneOtp') return;
    const t = setTimeout(() => inputs.current[0]?.focus(), 280);
    return () => clearTimeout(t);
  }, [mode]);

  const finishSignIn = async (response: AuthSessionResponse) => {
    await completeSignIn(response);
    const target = await resolvePostLoginRoute(response.user.id);
    if (router.canDismiss()) router.dismissAll();
    router.replace(target);
  };

  const showDevPhoneCode = async (target: string) => {
    if (!__DEV__) return;
    for (let i = 0; i < 8; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        const code = await authApi.devPhoneCode(target);
        if (code) {
          setDevCode(code);
          return;
        }
      } catch {
        return;
      }
    }
  };

  const sendPhoneCode = async () => {
    if (busy || !phoneReady) return;
    setBusy(true);
    setError(null);
    setDevCode(null);
    try {
      await authApi.requestPhoneOtp(e164);
      setDigits(Array(OTP_LENGTH).fill(''));
      setMode('phoneOtp');
      setCooldown(RESEND_SEC);
      void showDevPhoneCode(e164);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (mode !== 'phone' || !phoneReady || busy) return;
    if (autoSentFor.current === phone) return;
    autoSentFor.current = phone;
    void sendPhoneCode();
    // Auto-continue once a full valid number is entered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, phoneReady, mode, busy]);

  const verifyPhone = async (code: string) => {
    if (code.length < OTP_LENGTH || verifying.current) return;
    verifying.current = true;
    setBusy(true);
    setError(null);
    try {
      await finishSignIn(await authApi.verifyPhoneOtp(e164, code));
    } catch (err) {
      setError(describeApiError(err));
      setDigits(Array(OTP_LENGTH).fill(''));
      inputs.current[0]?.focus();
    } finally {
      verifying.current = false;
      setBusy(false);
    }
  };

  const submitGoogle = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const idToken = await requestGoogleIdToken();
      if (!idToken) return;
      const sessionResponse = await authApi.loginWithGoogle(idToken);
      await completeSignIn(sessionResponse);
      await profileApi.importGoogleAvatar(idToken).catch(() => undefined);
      await refresh({ force: true });
      const target = await resolvePostLoginRoute(sessionResponse.user.id);
      if (router.canDismiss()) router.dismissAll();
      router.replace(target);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? describeApiError(err)
          : err instanceof Error
            ? err.message
            : 'Google sign-in failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0 || busy) return;
    setError(null);
    try {
      await authApi.requestPhoneOtp(e164);
      void showDevPhoneCode(e164);
      setCooldown(RESEND_SEC);
    } catch (err) {
      setError(describeApiError(err));
    }
  };

  const setDigit = (index: number, raw: string) => {
    const clean = raw.replace(/[^0-9]/g, '');
    if (error) setError(null);
    const next = [...digits];
    if (clean.length > 1) {
      clean.slice(0, OTP_LENGTH - index).split('').forEach((d, i) => {
        next[index + i] = d;
      });
    } else {
      next[index] = clean;
    }
    setDigits(next);
    const focusAt = Math.min(index + Math.max(clean.length, 1) - (clean ? 0 : 1), OTP_LENGTH - 1);
    if (clean && index < OTP_LENGTH - 1 && clean.length === 1) inputs.current[index + 1]?.focus();
    else if (clean.length > 1) inputs.current[focusAt]?.focus();
    if (next.every(Boolean)) void verifyPhone(next.join(''));
  };

  const onOtpKey = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
    }
  };

  const openSheet = () => {
    setMode('phone');
    setError(null);
    setSheetHidden(false);
    translateY.value = withSpring(0, { damping: 22, stiffness: 220, mass: 0.85 });
  };

  const hideSheet = () => {
    setSheetHidden(true);
  };

  const dismissSheet = () => {
    translateY.value = withTiming(height, { duration: 260 }, (finished) => {
      if (finished) runOnJS(hideSheet)();
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .failOffsetX([-28, 28])
    .onBegin(() => {
      dragStartY.value = translateY.value;
    })
    .onUpdate((event) => {
      translateY.value = Math.max(0, dragStartY.value + event.translationY);
    })
    .onEnd((event) => {
      if (translateY.value > 140 || event.velocityY > 900) {
        translateY.value = withTiming(height, { duration: 260 }, (finished) => {
          if (finished) runOnJS(hideSheet)();
        });
        return;
      }
      translateY.value = withSpring(0, { damping: 22, stiffness: 240, mass: 0.8 });
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const landingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [0, height * 0.18, height * 0.48], [0, 0.4, 1], 'clamp'),
  }));

  const incomingStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
  }));

  const dimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [0, height * 0.55], [0.38, 0.08], 'clamp'),
  }));

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style={sheetHidden ? 'dark' : 'light'} />

      <View style={StyleSheet.absoluteFill}>
        <Image source={GYM_SLIDES[slide]} contentFit="cover" style={styles.hero} />
        <Animated.View style={[StyleSheet.absoluteFill, incomingStyle]}>
          <Image source={GYM_SLIDES[nextSlide]} contentFit="cover" style={styles.hero} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[styles.dim, dimStyle]} />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', '#FFFFFF']}
          locations={[0, 0.45, 1]}
          style={styles.whiteFade}
        />
      </View>

      <Animated.View
        pointerEvents={sheetHidden ? 'auto' : 'none'}
        style={[styles.landing, { paddingBottom: Math.max(insets.bottom, 16) }, landingStyle]}
      >
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.dot, i === slide % 3 ? styles.dotOn : styles.dotOff]} />
          ))}
        </View>
        <Text style={styles.landTitle}>Build Strength</Text>
        <Text style={styles.landTitle}>Own Your Day</Text>
        <Text style={styles.landSub}>Workouts, meals, and AI coaching — in one place.</Text>
        <View style={styles.landSpacer} />
        <Text style={styles.landHint}>Let&apos;s get moving!</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start training"
          onPress={openSheet}
          style={({ pressed }) => [styles.cta3d, styles.cta3dOn, pressed && styles.cta3dPressed]}
        >
          <View style={[styles.ctaFace, styles.landCta]}>
            <Text style={styles.landCtaText}>READY. SET. TRAIN</Text>
          </View>
        </Pressable>
      </Animated.View>

      <Animated.View
        pointerEvents={sheetHidden ? 'none' : 'auto'}
        style={[styles.sheetDock, { bottom: kbHeight }, sheetStyle]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={dismissSheet}
          style={styles.closeBtn}
          hitSlop={8}
        >
          <X size={16} color="#5A5A5A" strokeWidth={2.4} />
        </Pressable>

        <GestureDetector gesture={pan}>
          <KeyboardAvoidingView style={styles.sheet}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.sheetInner,
                {
                  minHeight:
                    kbHeight > 0
                      ? undefined
                      : Math.round(height * (mode === 'phoneOtp' ? 0.56 : 0.7)),
                  paddingBottom: Math.max(insets.bottom, 14) + (kbHeight > 0 ? 8 : 0),
                },
              ]}
            >
              <Text style={styles.sheetTitle}>You&apos;re Almost There!</Text>

              {mode === 'phone' ? (
                <>
                  <Text style={styles.fieldLabel}>Enter Mobile Number</Text>
                  <View style={styles.phoneBox}>
                    <Text style={styles.dial}>{DIAL}</Text>
                    <IndiaFlagIcon />
                    <View style={styles.flagLine} />
                    <TextInput
                      value={phone}
                      onChangeText={(v) => {
                        setPhone(nationalDigits(v).slice(0, 10));
                        if (error) setError(null);
                      }}
                      keyboardType="phone-pad"
                      textContentType="telephoneNumber"
                      autoComplete="tel-national"
                      importantForAutofill="yes"
                      style={styles.phoneInput}
                    />
                  </View>

                  <PrimaryButton
                    label="SEND OTP"
                    enabled={phoneReady}
                    loading={busy}
                    onPress={sendPhoneCode}
                  />

                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: whatsapp }}
                    onPress={() => setWhatsapp((v) => !v)}
                    style={styles.checkRow}
                  >
                    <View style={[styles.check, whatsapp && styles.checkOn]}>
                      {whatsapp ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
                    </View>
                    <Text style={styles.checkLabel}>I agree to receive updates over whatsapp</Text>
                  </Pressable>

                  <Text style={styles.legalLead}>By signing up, you agree to the</Text>
                  <Text style={styles.legalLinks}>
                    <Text style={styles.legalLink} onPress={() => safePush('/terms')}>
                      Terms of Service
                    </Text>
                    {' and '}
                    <Text style={styles.legalLink} onPress={() => safePush('/privacy')}>
                      Privacy Policy
                    </Text>
                  </Text>

                  <View style={styles.orSocial}>
                    <View style={styles.orTrack}>
                      <OrSocialConnectors />
                      <Text style={styles.orText}>Or</Text>
                    </View>

                    <View style={styles.socialRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Apple"
                        onPress={() =>
                          Alert.alert('Apple', 'Apple sign-in will be available soon.')
                        }
                        style={styles.socialCol}
                      >
                        <View style={styles.socialBtn}>
                          <AppleIcon size={26} color="#111111" />
                        </View>
                        <Text style={styles.socialLabel}>Apple</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Google"
                        onPress={() => void submitGoogle()}
                        style={styles.socialCol}
                      >
                        <View style={styles.socialBtn}>
                          <GoogleIcon size={24} />
                        </View>
                        <Text style={styles.socialLabel}>Google</Text>
                      </Pressable>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.otpHead}>
                    <Text style={styles.fieldLabel}>Enter OTP</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Edit phone number"
                      onPress={() => {
                        Keyboard.dismiss();
                        setMode('phone');
                        setError(null);
                        setDigits(Array(OTP_LENGTH).fill(''));
                      }}
                    >
                      <Text style={styles.otpPhone}>{e164}</Text>
                    </Pressable>
                  </View>
                  <View style={styles.otpRow}>
                    {digits.map((digit, index) => (
                      <TextInput
                        key={index}
                        ref={(el) => {
                          inputs.current[index] = el;
                        }}
                        value={digit}
                        onChangeText={(v) => setDigit(index, v)}
                        onKeyPress={(e) => onOtpKey(index, e.nativeEvent.key)}
                        keyboardType="number-pad"
                        textContentType="oneTimeCode"
                        maxLength={index === 0 ? OTP_LENGTH : 1}
                        style={styles.otpBox}
                        accessibilityLabel={`Digit ${index + 1}`}
                      />
                    ))}
                  </View>

                  <PrimaryButton
                    label="VERIFY"
                    enabled={otpReady}
                    loading={busy}
                    onPress={() => verifyPhone(digits.join(''))}
                  />

                  <Pressable onPress={resend} disabled={cooldown > 0} style={styles.resend}>
                    <Text style={[styles.resendText, cooldown > 0 && styles.resendWait]}>
                      {cooldown > 0 ? `RESEND OTP  ${cooldown}s` : 'RESEND OTP'}
                    </Text>
                  </Pressable>
                </>
              )}

              {error ? <Text style={styles.error}>{error}</Text> : null}
              {devCode && mode === 'phoneOtp' ? (
                <Text style={styles.devCode}>Development code: {devCode}</Text>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>
        </GestureDetector>
      </Animated.View>
    </GestureHandlerRootView>
  );
}

function PrimaryButton({
  label,
  enabled,
  loading,
  onPress,
}: {
  label: string;
  enabled: boolean;
  loading: boolean;
  onPress: () => void;
}) {
  const active = enabled && !loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !active, busy: loading }}
      disabled={!active}
      onPress={onPress}
      style={({ pressed }) => [
        styles.cta3d,
        active ? styles.cta3dOn : styles.cta3dOff,
        pressed && active && styles.cta3dPressed,
      ]}
    >
      <View style={[styles.ctaFace, styles.cta, active ? styles.ctaOn : styles.ctaOff]}>
        {loading ? (
          <ActivityIndicator color={active ? '#FFFFFF' : BTN_OFF_TEXT} />
        ) : (
          <Text style={[styles.ctaText, active ? styles.ctaTextOn : styles.ctaTextOff]}>{label}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#111111' },
  hero: { width: '100%', height: '100%' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#000000' },
  whiteFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '42%',
  },
  landing: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '42%',
    backgroundColor: '#F7F7F7',
    paddingHorizontal: 28,
    paddingTop: 22,
    zIndex: 2,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 16 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotOn: { backgroundColor: '#2F2F2F' },
  dotOff: { backgroundColor: '#D0D0D0' },
  landTitle: {
    textAlign: 'center',
    color: INK,
    fontSize: 26,
    lineHeight: 32,
    fontFamily: 'Inter_700Bold',
  },
  landSub: {
    marginTop: 10,
    textAlign: 'center',
    color: MUTED,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
  },
  landSpacer: { flex: 1 },
  landHint: {
    textAlign: 'center',
    color: '#4A4A4A',
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    marginBottom: 12,
  },
  landCta: {
    height: 52,
    borderRadius: 14,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  landCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    letterSpacing: 1.1,
    fontFamily: 'Inter_700Bold',
  },
  sheetDock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 3,
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    top: -46,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
    elevation: 3,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
  },
  sheetInner: {
    paddingHorizontal: 22,
    paddingTop: 22,
  },
  sheetTitle: {
    color: INK,
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
    marginBottom: 22,
  },
  fieldLabel: {
    color: MUTED,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  phoneBox: {
    height: 54,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  dial: { color: INK, fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  flagLine: { width: 1.5, height: 22, backgroundColor: '#D0D0D0', borderRadius: 1 },
  phoneInput: {
    flex: 1,
    color: INK,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    paddingVertical: 0,
  },
  cta3d: {
    marginTop: 4,
    borderRadius: 14,
    paddingBottom: 4,
  },
  cta3dOn: { backgroundColor: GREEN_LIP },
  cta3dOff: { backgroundColor: '#D8D8D8' },
  cta3dPressed: { paddingBottom: 1, marginTop: 7 },
  ctaFace: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  cta: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaOn: { backgroundColor: GREEN },
  ctaOff: { backgroundColor: '#F2F2F2' },
  ctaText: { fontSize: 15, letterSpacing: 1, fontFamily: 'Inter_700Bold' },
  ctaTextOn: { color: '#FFFFFF' },
  ctaTextOff: { color: BTN_OFF_TEXT },
  checkRow: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#CFCFCF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: GREEN, borderColor: GREEN },
  checkLabel: { flex: 1, color: '#5A5A5A', fontSize: 13, fontFamily: 'Inter_400Regular' },
  legalLead: {
    marginTop: 16,
    textAlign: 'center',
    color: MUTED,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  legalLinks: {
    marginTop: 2,
    textAlign: 'center',
    color: MUTED,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  legalLink: {
    color: '#6A6A6A',
    textDecorationLine: 'underline',
    fontFamily: 'Inter_500Medium',
  },
  orSocial: {
    marginTop: 32,
    alignSelf: 'center',
    width: 248,
    alignItems: 'center',
  },
  orTrack: {
    width: 248,
    height: 42,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  orText: {
    position: 'absolute',
    top: 2,
    color: '#B0B0B0',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
  },
  socialRow: {
    marginTop: 10,
    marginBottom: 14,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  socialCol: { alignItems: 'center', gap: 8 },
  socialBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialLabel: { color: '#4A4A4A', fontSize: 12, fontFamily: 'Inter_400Regular' },
  otpHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  otpPhone: {
    color: MUTED,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    textDecorationLine: 'underline',
    textDecorationColor: MUTED,
  },
  otpRow: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  otpBox: {
    width: 42,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D8D8D8',
    textAlign: 'center',
    fontSize: 20,
    color: INK,
    fontFamily: 'Inter_600SemiBold',
  },
  resend: { marginTop: 16, alignItems: 'center', marginBottom: 8 },
  resendText: { color: GREEN, fontSize: 13, letterSpacing: 0.6, fontFamily: 'Inter_700Bold' },
  resendWait: { color: '#A8A8A8' },
  error: {
    marginTop: 12,
    textAlign: 'center',
    color: '#D14343',
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  devCode: {
    marginTop: 8,
    textAlign: 'center',
    color: GREEN,
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
});
