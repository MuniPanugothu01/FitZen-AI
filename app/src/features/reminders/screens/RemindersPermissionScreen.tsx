import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_NAME } from '@/src/constants/app';
import { setRemindersEnabled } from '@/src/features/reminders/data/remindersPrefs';

/**
 * System-style notification permission sheet — same flow real apps use after
 * the reminders pitch: explain why, then Allow / Don't Allow.
 */
export function RemindersPermissionScreen() {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const finish = async (enabled: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await setRemindersEnabled(enabled);
      if (enabled) {
        router.replace('/reminders-manage');
      } else {
        router.replace('/settings');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, 20) }]}>
      <StatusBar style="light" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        style={styles.backdrop}
        onPress={() => void finish(false)}
      />

      <View style={[styles.sheet, Platform.OS === 'ios' ? styles.sheetIos : styles.sheetAndroid]}>
        <Image
          source={require('../../../../assets/icon.png')}
          style={styles.appIcon}
          contentFit="cover"
        />
        <Text style={styles.title}>
          “{APP_NAME}” Would Like to Send You Notifications
        </Text>
        <Text style={styles.body}>
          Reminders can include alerts, sounds, and icon badges for workouts, hydration, and
          daily health goals. You can change this anytime in Settings.
        </Text>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Don't Allow"
            disabled={busy}
            onPress={() => void finish(false)}
            style={[styles.actionBtn, styles.actionSecondary]}
          >
            <Text style={styles.actionSecondaryText}>Don’t Allow</Text>
          </Pressable>
          <View style={styles.actionSplit} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Allow"
            disabled={busy}
            onPress={() => void finish(true)}
            style={[styles.actionBtn, styles.actionPrimary]}
          >
            {busy ? (
              <ActivityIndicator color="#007AFF" />
            ) : (
              <Text style={styles.actionPrimaryText}>Allow</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    backgroundColor: '#F2F2F7',
    overflow: 'hidden',
    zIndex: 2,
  },
  sheetIos: {
    borderRadius: 14,
  },
  sheetAndroid: {
    borderRadius: 28,
    paddingTop: 8,
  },
  appIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 12,
    marginTop: 22,
    marginBottom: 14,
  },
  title: {
    textAlign: 'center',
    color: '#000000',
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
    paddingHorizontal: 20,
  },
  body: {
    marginTop: 8,
    textAlign: 'center',
    color: '#3C3C43',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_400Regular',
    paddingHorizontal: 22,
    marginBottom: 18,
  },
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(60,60,67,0.29)',
    flexDirection: 'row',
    minHeight: 48,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  actionSplit: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(60,60,67,0.29)',
  },
  actionSecondary: {},
  actionPrimary: {},
  actionSecondaryText: {
    color: '#007AFF',
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
  },
  actionPrimaryText: {
    color: '#007AFF',
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_600SemiBold',
  },
});
