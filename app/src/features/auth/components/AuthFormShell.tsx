import { useState, type ReactNode } from 'react';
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
  type TextInputProps,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Eye, EyeOff } from 'lucide-react-native';

export const AUTH_NAVY = '#1B1F4A';
export const AUTH_NAVY_SOFT = '#4A4F86';
export const AUTH_MUTED = '#9A9CB0';
const LIME = '#C6E65A';
const LINE = '#DCDDE6';

/**
 * Lime-glow header ("Hello" + subtitle) with a rounded white form sheet.
 */
export function AuthFormShell({
  subtitle,
  headerRatio = 0.36,
  children,
}: {
  subtitle: string;
  headerRatio?: number;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const headerH = Math.round(height * headerRatio);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={[LIME, '#D9F08A', '#E9F7BC']}
        style={[styles.header, { height: headerH + 40 }]}
      >
        <View
          pointerEvents="none"
          style={[
            styles.circleLarge,
            { width: width * 0.95, height: width * 0.95, right: -width * 0.4 },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.circleSmall,
            { width: width * 0.55, height: width * 0.55, left: -width * 0.22 },
          ]}
        />
        <Text style={[styles.hello, { marginTop: insets.top + headerH * 0.3 }]}>
          Hello
        </Text>
        <Text style={styles.hello}>{subtitle}</Text>
      </LinearGradient>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scroll, { paddingTop: headerH }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 20) + 16 },
            ]}
          >
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export function AuthInput({
  label,
  first,
  ...inputProps
}: TextInputProps & { label: string; first?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isPassword = Boolean(inputProps.secureTextEntry);
  const ToggleIcon = revealed ? EyeOff : Eye;
  return (
    <>
      <Text style={[styles.label, !first && styles.labelGap]}>{label}</Text>
      <View
        style={[
          styles.inputRow,
          { borderBottomColor: focused ? AUTH_NAVY_SOFT : LINE },
        ]}
      >
        <TextInput
          placeholderTextColor={AUTH_MUTED}
          {...inputProps}
          secureTextEntry={isPassword && !revealed}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={styles.input}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            hitSlop={10}
            onPress={() => setRevealed((v) => !v)}
            style={styles.revealBtn}
          >
            <ToggleIcon size={20} color={focused ? AUTH_NAVY_SOFT : AUTH_MUTED} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

export function AuthGradientButton({
  label,
  onPress,
  marginTop = 40,
  loading = false,
}: {
  label: string;
  onPress: () => void;
  marginTop?: number;
  loading?: boolean;
}) {
  const { width } = useWindowDimensions();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled: loading }}
      disabled={loading}
      onPress={onPress}
      style={[styles.button, { width: Math.min(width * 0.72, 300), marginTop }]}
    >
      <LinearGradient
        colors={[AUTH_NAVY_SOFT, '#2A2E62', AUTH_NAVY]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[StyleSheet.absoluteFill, styles.buttonFill]}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>{label.toUpperCase()}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export function AuthFooterLink({
  prompt,
  action,
  onPress,
}: {
  prompt: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerMuted}>{prompt}</Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={action}
        hitSlop={8}
        onPress={onPress}
      >
        <Text style={styles.footerLink}>{action}</Text>
      </Pressable>
    </View>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.error}>{message}</Text>;
}

export function AuthNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text style={styles.notice}>{message}</Text>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flex: {
    flex: 1,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 32,
    overflow: 'hidden',
  },
  circleLarge: {
    position: 'absolute',
    top: -120,
    borderRadius: 9999,
    backgroundColor: 'rgba(230,248,160,0.55)',
  },
  circleSmall: {
    position: 'absolute',
    top: 40,
    borderRadius: 9999,
    backgroundColor: 'rgba(190,226,80,0.35)',
  },
  hello: {
    fontSize: 30,
    lineHeight: 38,
    fontFamily: 'Inter_600SemiBold',
    color: AUTH_NAVY,
  },
  scroll: {
    flexGrow: 1,
  },
  sheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 32,
    paddingTop: 36,
    shadowColor: AUTH_NAVY,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 6,
  },
  label: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
    color: AUTH_NAVY,
  },
  labelGap: {
    marginTop: 30,
  },
  inputRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1.2,
  },
  input: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 0,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: AUTH_NAVY,
  },
  revealBtn: {
    paddingLeft: 10,
    paddingVertical: 6,
  },
  error: {
    marginTop: 14,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
    color: '#E5484D',
  },
  notice: {
    marginTop: 14,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
    color: AUTH_NAVY_SOFT,
  },
  button: {
    alignSelf: 'center',
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    shadowColor: AUTH_NAVY,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  buttonFill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.2,
    color: '#FFFFFF',
  },
  footer: {
    marginTop: 36,
    alignItems: 'flex-end',
    gap: 6,
  },
  footerMuted: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
    color: AUTH_MUTED,
  },
  footerLink: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
    color: AUTH_NAVY,
  },
});
