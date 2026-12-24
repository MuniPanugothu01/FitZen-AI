import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;

let configured = false;

function configureGoogleSignIn() {
  if (!webClientId) throw new Error('Google sign-in is not configured.');
  if (!configured) {
    GoogleSignin.configure({ webClientId });
    configured = true;
  }
}

/** Clears the cached Google account so the next sign-in shows the account picker. */
export async function signOutGoogle() {
  try {
    configureGoogleSignIn();
    await GoogleSignin.signOut();
  } catch {
    // No cached Google session, or Google sign-in is unavailable on this build.
  }
}

/** ID token for the Google account already on this device, or null when none is signed in. */
export async function currentGoogleIdToken(): Promise<string | null> {
  try {
    configureGoogleSignIn();
    if (!GoogleSignin.hasPreviousSignIn()) return null;
    const response = await GoogleSignin.signInSilently();
    if (response.type !== 'success' || !response.data.idToken) return null;
    return response.data.idToken;
  } catch {
    return null;
  }
}

/** Opens the Google account picker and returns an ID token for the FitZen backend. */
export async function requestGoogleIdToken(): Promise<string | null> {
  configureGoogleSignIn();
  // Android reuses the last Google account unless that session is cleared first.
  await GoogleSignin.signOut().catch(() => undefined);
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response)) return null;
  if (!response.data.idToken) throw new Error('Google did not return a sign-in token.');
  return response.data.idToken;
}
