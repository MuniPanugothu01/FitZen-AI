import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { PASSWORD_MIN_LENGTH, RegisterRequestSchema } from '@fitzen/contracts';
import {
  AuthError,
  AuthFooterLink,
  AuthFormShell,
  AuthGradientButton,
  AuthInput,
} from '@/src/features/auth/components/AuthFormShell';
import { authApi } from '@/src/lib/api/authApi';
import { describeApiError } from '@/src/lib/api/errors';

/**
 * Create account — same lime header + white sheet as Sign In.
 */
export function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clearError = () => {
    if (error) setError(null);
  };

  const submit = async () => {
    if (submitting) return;
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    const parsed = RegisterRequestSchema.safeParse({ displayName: name, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check your details.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await authApi.register(parsed.data);
      router.push({
        pathname: '/(auth)/verify-otp',
        params: { email: parsed.data.email, mode: 'verify_email' },
      });
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell subtitle="Sign Up" headerRatio={0.3}>
      <AuthInput
        first
        label="Full Name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          clearError();
        }}
        placeholder="John Doe"
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
      />

      <AuthInput
        label="Email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          clearError();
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
          clearError();
        }}
        placeholder="••••••"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
      />

      <AuthInput
        label="Confirm Password"
        value={confirm}
        onChangeText={(v) => {
          setConfirm(v);
          clearError();
        }}
        placeholder="••••••"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      <AuthError message={error} />

      <AuthGradientButton label="Sign Up" onPress={submit} marginTop={36} loading={submitting} />

      <View style={styles.flex} />

      <AuthFooterLink
        prompt="Already have an account?"
        action="Sign In"
        onPress={() => router.replace('/(auth)/sign-in')}
      />
    </AuthFormShell>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
