import { AVATAR_MAX_BYTES } from '@fitzen/contracts';
import { detectMediaType } from '@fitzen/backend-shared';

const GOOGLE_PHOTO_HOST = /(^|\.)googleusercontent\.com$/;

type TokenInfo = {
  aud?: string;
  iss?: string;
  picture?: string;
  email_verified?: string | boolean;
  exp?: string;
};

function googlePhotoUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !GOOGLE_PHOTO_HOST.test(url.hostname)) return null;
    return `${url.toString().replace(/=s\d+(?:-c)?$/, '')}=s256-c`;
  } catch {
    return null;
  }
}

/** Reads the Google account photo URL from a verified ID token. */
export async function googlePictureFromIdToken(idToken: string, webClientId: string): Promise<string | null> {
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!response.ok) throw new Error('Google token was rejected.');
  const body = (await response.json()) as TokenInfo;
  const issuerOk = body.iss === 'accounts.google.com' || body.iss === 'https://accounts.google.com';
  const verified = body.email_verified === true || body.email_verified === 'true';
  const expiresAt = Number(body.exp);
  if (!issuerOk || body.aud !== webClientId || !verified || !Number.isFinite(expiresAt) || expiresAt * 1000 <= Date.now()) {
    throw new Error('Google token was rejected.');
  }
  return googlePhotoUrl(body.picture);
}

/** Downloads a Google-hosted profile photo and returns JPEG or PNG bytes. */
export async function downloadGooglePhoto(pictureUrl: string): Promise<{ mimeType: 'image/jpeg' | 'image/png'; bytes: Buffer } | null> {
  const response = await fetch(pictureUrl, { redirect: 'follow' });
  if (!response.ok) return null;
  const finalUrl = new URL(response.url || pictureUrl);
  if (finalUrl.protocol !== 'https:' || !GOOGLE_PHOTO_HOST.test(finalUrl.hostname)) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0 || bytes.length > AVATAR_MAX_BYTES) return null;
  const mimeType = detectMediaType(bytes);
  if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') return null;
  return { mimeType, bytes };
}
