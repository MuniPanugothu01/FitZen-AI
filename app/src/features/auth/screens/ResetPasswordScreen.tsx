import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { NewPasswordSchema } from '@fitzen/contracts';
import {
  AuthError,
  AuthFooterLink,
  AuthFormShell,
  AuthGradientButton,
  AuthInput,
  AuthNotice,
} from '@/src/features/auth/components/AuthFormShell';
import { authFlowMemory } from '@/src/features/auth/data/authFlowMemory';
import { authApi } from '@/src/lib/api/authApi';
import { ApiError, describeApiError } from '@/src/lib/api/errors';

/**
 * New password after a verified reset code — same shell as Sign In.
 */
export function ResetPasswordScreen() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const clearError = () => {
    if (error) setError(null);
  };

  const submit = async () => {
    if (submitting) return;
    if (done) {
      router.replace('/(auth)/sign-in');
      return;
    }
    const resetToken = authFlowMemory.getResetToken();
    if (!resetToken) {
      setError('Your reset session has expired. Please request a new code.');
      return;
    }
    const parsed = NewPasswordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please choose a stronger password.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await authApi.resetPassword(resetToken, parsed.data);
      authFlowMemory.clearResetToken();
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'unauthenticated') {
        authFlowMemory.clearResetToken();
        setError('Your reset session has expired. Please request a new code.');
      } else {
        setError(describeApiError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthFormShell subtitle="Reset Password">
      <AuthInput
        first
        label="New Password"
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          clearError();
        }}
        placeholder="••••••••"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        editable={!done}
      />

      <AuthInput
        label="Confirm Password"
        value={confirm}
        onChangeText={(v) => {
          setConfirm(v);
          clearError();
        }}
        placeholder="••••••••"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!done}
      />

      <AuthError message={error} />
      <AuthNotice
        message={done ? 'Password updated. All devices were signed out — sign in with your new password.' : null}
      />

      <AuthGradientButton
        label={done ? 'Go to Sign In' : 'Reset Password'}
        onPress={submit}
        marginTop={36}
        loading={submitting}
      />

      <View style={styles.flex} />

      <AuthFooterLink
        prompt="Remembered it?"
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
