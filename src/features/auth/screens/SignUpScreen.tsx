import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import {
  AuthError,
  AuthFooterLink,
  AuthFormShell,
  AuthGradientButton,
  AuthInput,
} from '@/src/features/auth/components/AuthFormShell';
import { startOnboardingDraft } from '@/src/features/onboarding/data/onboardingStorage';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Create account — same lime header + white sheet as Sign In.
 */
export function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const clearError = () => {
    if (error) setError(null);
  };

  const submit = () => {
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    startOnboardingDraft({ displayName: name.trim() }).finally(() => {
      router.replace('/(onboarding)/welcome');
    });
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

      <AuthGradientButton label="Sign Up" onPress={submit} marginTop={36} />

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
