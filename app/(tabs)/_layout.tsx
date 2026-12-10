import { Redirect, Tabs } from 'expo-router';
import { HomeTabBar } from '@/src/components/navigation/HomeTabBar';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { useTheme } from '@/src/theme/ThemeContext';

/**
 * Post-onboarding tabs — floating pill bar with themed scenes.
 */
export default function TabsLayout() {
  const { colors } = useTheme();
  const { status } = useAuth();

  if (status === 'signedOut') {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <Tabs
      tabBar={(props) => (
        <HomeTabBar state={props.state} navigateToTab={props.navigateToTab} />
      )}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="food" options={{ title: 'Nutrition' }} />
      <Tabs.Screen name="ai-coach" options={{ title: 'AI Coach' }} />
      <Tabs.Screen name="workout" options={{ title: 'Workout' }} />
      <Tabs.Screen name="coach" options={{ title: 'Get Coach' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
