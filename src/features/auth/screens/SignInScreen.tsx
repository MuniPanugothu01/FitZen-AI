import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import {
  AUTH_NAVY,
  AuthError,
  AuthFooterLink,
  AuthFormShell,
  AuthGradientButton,
  AuthInput,
} from '@/src/features/auth/components/AuthFormShell';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Email + password sign in — lime header with white form sheet.
 */
export function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError(null);
    if (router.canDismiss()) router.dismissAll();
    router.replace('/(tabs)/home');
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

      <AuthGradientButton label="Sign In" onPress={submit} />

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
