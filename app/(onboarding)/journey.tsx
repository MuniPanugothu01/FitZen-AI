import { Redirect } from 'expo-router';

/** Journey is now slide 3 in the welcome carousel. */
export default function JourneyRoute() {
  return <Redirect href="/(onboarding)/welcome" />;
}
