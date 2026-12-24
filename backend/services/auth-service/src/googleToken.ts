export type GoogleIdentity = {
  sub: string;
  email: string;
  name: string;
};

type TokenInfo = {
  aud?: string;
  iss?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  exp?: string;
};

/** Confirms a Google ID token with Google and returns the verified email identity. */
export async function verifyGoogleIdToken(idToken: string, webClientId: string): Promise<GoogleIdentity> {
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!response.ok) throw new Error('Google token was rejected.');
  const body = (await response.json()) as TokenInfo;
  const issuerOk = body.iss === 'accounts.google.com' || body.iss === 'https://accounts.google.com';
  const verified = body.email_verified === true || body.email_verified === 'true';
  const expiresAt = Number(body.exp);
  if (!issuerOk || body.aud !== webClientId || !verified || !body.sub || !body.email || !Number.isFinite(expiresAt) || expiresAt * 1000 <= Date.now()) {
    throw new Error('Google token was rejected.');
  }
  return {
    sub: body.sub,
    email: body.email.trim().toLowerCase(),
    name: body.name?.trim() || body.email.split('@')[0] || 'FitZen user',
  };
}
