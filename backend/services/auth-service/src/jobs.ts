import { z } from 'zod';
import { defineJob } from '@fitzen/backend-shared/queue';
import { AUTH_QUEUE } from './config';

/**
 * auth-jobs payloads carry only an opaque user id and a time bucket. Codes are
 * generated inside the worker so OTPs never sit in Redis.
 */
const payload = z.strictObject({
  userId: z.string().regex(/^[a-f0-9]{24}$/),
  bucket: z.number().int().positive(),
});
export type AuthJobPayload = z.infer<typeof payload>;

/** One job per user per minute; duplicate submissions inside the window are ignored. */
export const minuteBucket = (now = Date.now()) => Math.floor(now / 60_000);

export const SendVerificationCodeJob = defineJob({
  queue: AUTH_QUEUE,
  name: 'send-verification-code',
  schema: payload,
  jobId: (data) => `verify-email_${data.userId}_${data.bucket}`,
});

export const SendPasswordResetCodeJob = defineJob({
  queue: AUTH_QUEUE,
  name: 'send-password-reset-code',
  schema: payload,
  jobId: (data) => `reset-password_${data.userId}_${data.bucket}`,
});

export const SendPhoneCodeJob = defineJob({
  queue: AUTH_QUEUE,
  name: 'send-phone-code',
  schema: payload,
  jobId: (data) => `verify-phone_${data.userId}_${data.bucket}`,
});

export const SendAccountExistsNoticeJob = defineJob({
  queue: AUTH_QUEUE,
  name: 'send-account-exists-notice',
  schema: payload,
  jobId: (data) => `account-exists_${data.userId}_${data.bucket}`,
});
