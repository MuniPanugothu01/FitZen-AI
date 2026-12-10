import { SignJWT, importPKCS8, importSPKI, jwtVerify, type CryptoKey } from 'jose';
import { randomToken, sha256 } from './crypto';

export const ACCESS_TOKEN_ALG = 'EdDSA';

export type TokenKeys = { privateKey: CryptoKey; publicKey: CryptoKey };

export async function importTokenKeys(privatePem: string, publicPem: string): Promise<TokenKeys> {
  return {
    privateKey: await importPKCS8(privatePem, ACCESS_TOKEN_ALG),
    publicKey: await importSPKI(publicPem, ACCESS_TOKEN_ALG),
  };
}

export type TokenSettings = {
  keys: TokenKeys;
  issuer: string;
  audience: string;
  accessTtlSec: number;
  refreshTtlDays: number;
};

export async function signAccessToken(settings: TokenSettings, userId: string, sessionId: string) {
  const expiresAt = new Date(Date.now() + settings.accessTtlSec * 1000);
  const token = await new SignJWT({ sid: sessionId, ver: 1 })
    .setProtectedHeader({ alg: ACCESS_TOKEN_ALG, typ: 'JWT' })
    .setIssuer(settings.issuer)
    .setAudience(settings.audience)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .setJti(randomToken(12))
    .sign(settings.keys.privateKey);
  return { token, expiresAt };
}

export async function verifyAccessToken(settings: TokenSettings, token: string) {
  const { payload } = await jwtVerify(token, settings.keys.publicKey, {
    issuer: settings.issuer,
    audience: settings.audience,
    algorithms: [ACCESS_TOKEN_ALG],
    requiredClaims: ['sub', 'sid', 'exp', 'iat'],
  });
  return payload;
}

/** Refresh tokens are `<sessionId>.<256-bit secret>`; only a SHA-256 hash is stored. */
export function newRefreshToken(sessionId: string) {
  const token = `${sessionId}.${randomToken(32)}`;
  return { token, hash: sha256(token) };
}

export function parseRefreshToken(token: string): { sessionId: string; hash: string } | null {
  const match = /^([a-f0-9]{24})\.([A-Za-z0-9_-]{40,64})$/.exec(token);
  if (!match) return null;
  return { sessionId: match[1], hash: sha256(token) };
}
