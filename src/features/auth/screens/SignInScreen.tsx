import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LoginRequestSchema } from '@fitzen/contracts';
import { safePush } from '@/src/utils/safeNavigation';
import {
  AUTH_NAVY,
  AuthError,
  AuthFooterLink,
  AuthFormShell,
  AuthGradientButton,
  AuthInput,
} from '@/src/features/auth/components/AuthFormShell';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { resolveSignedInRoute } from '@/src/features/auth/utils/postAuthRoute';
import { authApi } from '@/src/lib/api/authApi';
import { ApiError, describeApiError } from '@/src/lib/api/errors';

/**
 * Email + password sign in — lime header with white form sheet.
 */
export function SignInScreen() {
  const { completeSignIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) return;
    const parsed = LoginRequestSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.path[0] === 'password'
        ? 'Please enter your password.'
        : 'Please enter a valid email address.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const response = await authApi.login(parsed.data.email, parsed.data.password);
      await completeSignIn(response);
      const target = await resolveSignedInRoute(response.user.id);
      if (router.canDismiss()) router.dismissAll();
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        // The server has sent a fresh verification code.
        safePush({
          pathname: '/(auth)/verify-otp',
          params: { email: parsed.data.email, mode: 'verify_email' },
        });
        return;
      }
      setError(describeApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell subtitle="Sign In">
      <AuthInput
        first
        label="Email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          if (error) setError(null);
        }}
        placeholder="john@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />

      <AuthInput
        label="Password"
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          if (error) setError(null);
        }}
        placeholder="••••••"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Forgot password"
        hitSlop={8}
        onPress={() => safePush('/(auth)/forgot-password')}
        style={styles.forgot}
      >
        <Text style={styles.forgotText}>Forgot password?</Text>
      </Pressable>

      <AuthError message={error} />

      <AuthGradientButton label="Sign In" onPress={submit} loading={submitting} />

      <View style={styles.flex} />

      <AuthFooterLink
        prompt="Don't have an account?"
        action="Sign Up"
        onPress={() => router.replace('/(auth)/sign-up')}
      />
    </AuthFormShell>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  forgot: {
    alignSelf: 'flex-end',
    marginTop: 18,
  },
  forgotText: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
    color: AUTH_NAVY,
  },
});
