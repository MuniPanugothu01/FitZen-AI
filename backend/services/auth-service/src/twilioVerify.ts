import { AppError } from '@fitzen/backend-shared';
import type { AuthConfig } from './config';

const VERIFY_BASE = 'https://verify.twilio.com/v2/Services';
/** Shown in the Verify SMS instead of the Twilio service's old console name. */
const SMS_FRIENDLY_NAME = 'FitZen AI';

export function twilioVerifyConfigured(config: AuthConfig) {
  return Boolean(config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN && config.TWILIO_VERIFY_SERVICE_SID);
}

async function twilioPost(config: AuthConfig, path: string, params: Record<string, string>) {
  const auth = Buffer.from(`${config.TWILIO_ACCOUNT_SID}:${config.TWILIO_AUTH_TOKEN}`).toString('base64');
  let response: Response;
  try {
    response = await fetch(`${VERIFY_BASE}/${config.TWILIO_VERIFY_SERVICE_SID}/${path}`, {
      method: 'POST',
      headers: {
        authorization: `Basic ${auth}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Phone sign-in could not reach the SMS service. Please try again.');
  }
  const body = (await response.json().catch(() => ({}))) as { status?: string; code?: number; message?: string };
  return { ok: response.ok, status: response.status, body };
}

/** Asks Twilio Verify to text a code. The code itself stays with Twilio. */
export async function startPhoneVerification(config: AuthConfig, phone: string) {
  const result = await twilioPost(config, 'Verifications', {
    To: phone,
    Channel: 'sms',
    CustomFriendlyName: SMS_FRIENDLY_NAME,
  });
  if (result.ok && result.body.status === 'pending') return;
  if (result.status === 429 || result.body.code === 60203) {
    throw new AppError(429, 'RATE_LIMITED', 'Too many codes were requested. Please wait a few minutes and try again.');
  }
  throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'The verification code could not be sent. Please try again.');
}

/** Returns true only when Twilio marks this phone and code as approved. */
export async function checkPhoneVerification(config: AuthConfig, phone: string, code: string) {
  const result = await twilioPost(config, 'VerificationCheck', { To: phone, Code: code });
  if (result.ok) return result.body.status === 'approved';
  if (result.status === 404 || result.body.code === 20404) return false;
  if (result.status === 429 || result.body.code === 60202) {
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many incorrect codes. Request a new code.');
  }
  throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'The verification code could not be checked. Please try again.');
}
