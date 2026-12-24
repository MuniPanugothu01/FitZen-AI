import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeContext';

export function MediaUploadStatus({
  state,
  progress,
  message,
  onRetry,
  onCancel,
}: {
  state: 'idle' | 'uploading' | 'success' | 'error';
  progress?: number;
  message?: string;
  onRetry?: () => void;
  onCancel?: () => void;
}) {
  const { colors } = useTheme();
  if (state === 'idle') return null;
  return (
    <View style={styles.wrap}>
      {state === 'uploading' ? <ActivityIndicator color={colors.text} /> : null}
      <Text style={[styles.text, { color: colors.text }]}>
        {state === 'uploading'
          ? `Uploading${progress != null ? ` ${Math.round(progress * 100)}%` : '…'}`
          : state === 'success'
            ? 'Upload complete.'
            : (message ?? 'Upload failed.')}
      </Text>
      {state === 'uploading' && onCancel ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel upload" onPress={onCancel}>
          <Text style={{ color: colors.text }}>Cancel</Text>
        </Pressable>
      ) : null}
      {state === 'error' && onRetry ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Retry upload" onPress={onRetry}>
          <Text style={{ color: colors.text }}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  text: { fontFamily: 'Inter_500Medium', fontSize: 13 },
});
