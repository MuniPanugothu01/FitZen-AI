import Constants from 'expo-constants';

const GATEWAY_DEV_PORT = 8080;

/**
 * Base URL of the public API gateway. Set `EXPO_PUBLIC_API_URL` for real
 * builds; in development it falls back to the machine running the Expo dev
 * server (its LAN IP), port 8080.
 */
export function getApiBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:${GATEWAY_DEV_PORT}`;
  return `http://localhost:${GATEWAY_DEV_PORT}`;
}

export const REQUEST_TIMEOUT_MS = 15_000;
