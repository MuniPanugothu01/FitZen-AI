import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OnboardingPayload } from '@fitzen/contracts';

const KEY = 'fitzen.onboarding.submitKey';

type StoredKey = { userId: string; payloadHash: string; key: string };

/** FNV-1a; only used to tell payloads apart, not for security. */
function hashPayload(payload: OnboardingPayload) {
  const text = JSON.stringify(payload);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

function newKey() {
  const uuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.();
  if (uuid) return uuid;
  const part = () => Math.random().toString(36).slice(2, 12);
  return `${Date.now().toString(36)}-${part()}-${part()}`;
}

/**
 * Idempotency key for submitting this exact payload. It survives app restarts
 * so a retry after a lost response replays the first result instead of
 * creating a second write; a changed payload gets a new key.
 */
export async function getSubmissionKey(userId: string, payload: OnboardingPayload): Promise<string> {
  const payloadHash = hashPayload(payload);
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const stored = JSON.parse(raw) as StoredKey;
      if (stored.userId === userId && stored.payloadHash === payloadHash) return stored.key;
    }
  } catch {
    // fall through to a new key
  }
  const key = newKey();
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ userId, payloadHash, key } satisfies StoredKey));
  } catch {
    // best effort
  }
  return key;
}

export async function clearSubmissionKey() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
