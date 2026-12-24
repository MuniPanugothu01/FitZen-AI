import { Redirect } from 'expo-router';

export default function ResetPasswordRoute() {
  return <Redirect href="/(auth)/login" />;
}
