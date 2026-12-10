import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';
import { OTP_LENGTH } from '@fitzen/contracts';

/**
 * Argon2id with OWASP-recommended minimums (19 MiB memory, 2 iterations,
 * 1 lane). Parameters are encoded in the hash so they can be raised later.
 */
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export const hashPassword = (password: string) => argon2.hash(password, ARGON2_OPTIONS);

export async function verifyPassword(hash: string, password: string) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export const passwordNeedsRehash = (hash: string) => argon2.needsRehash(hash, ARGON2_OPTIONS);

/** Hash used for unknown accounts so login timing does not reveal existence. */
let dummyHash: Promise<string> | null = null;
export const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(24).toString('hex')));

/** SHA-256 is sufficient for 256-bit random tokens (not for passwords/OTPs). */
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export const generateOtp = () => String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');

/** Keyed hash so a database leak does not allow brute-forcing 4-digit codes offline. */
export const hashOtp = (secret: string, code: string) =>
  createHmac('sha256', secret).update(code).digest('hex');

export function safeEqualHex(a: string, b: string) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export const emailRateKey = (email: string) => sha256(email).slice(0, 32);
