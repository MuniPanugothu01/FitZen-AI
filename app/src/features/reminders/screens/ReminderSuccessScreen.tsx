import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { SuccessTickMark } from '@/src/features/reminders/components/SuccessTickMark';

/**
 * Post-SAVE confirmation — animated green tick + success copy.
 * Auto-returns to the reminders list after the animation plays.
 */
export function ReminderSuccessScreen() {
  useEffect(() => {
    const t = setTimeout(() => {
      router.replace('/reminders-timeline');
    }, 1800);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.center}>
        <SuccessTickMark size={112} />
        <Text style={styles.message}>Reminder set successfully</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  message: {
    marginTop: 18,
    color: '#212121',
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    fontFamily: 'Inter_500Medium',
  },
});
