import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { getRemindersEnabled } from '@/src/features/reminders/data/remindersPrefs';
import { RemindersIntroScreen } from '@/src/features/reminders/screens/RemindersIntroScreen';

/** Opens the pitch once; after Allow, jump straight to the manage list. */
export default function RemindersRoute() {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    void getRemindersEnabled().then(setEnabled);
  }, []);

  if (enabled === null) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <ActivityIndicator color="#1F6B5C" />
      </View>
    );
  }

  if (enabled) return <Redirect href="/reminders-timeline" />;
  return <RemindersIntroScreen />;
}
