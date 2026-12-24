import { Redirect } from 'expo-router';

export default function VerifyOtpRoute() {
  return <Redirect href="/(auth)/login" />;
}
