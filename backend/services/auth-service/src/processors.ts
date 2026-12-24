import { handler, UnrecoverableError } from '@fitzen/backend-shared/queue';
import type { Logger } from '@fitzen/backend-shared';
import type { AuthConfig } from './config';
import { generateOtp, hashOtp } from './crypto';
import {
  accountExistsEmail,
  passwordResetEmail,
  PermanentEmailError,
  verificationEmail,
  type EmailAdapter,
} from './email';
import {
  SendAccountExistsNoticeJob,
  SendPasswordResetCodeJob,
  SendPhoneCodeJob,
  SendVerificationCodeJob,
} from './jobs';
import type { AuthModels } from './models';
import { startPhoneVerification, twilioVerifyConfigured } from './twilioVerify';

export type ProcessorDeps = {
  config: AuthConfig;
  models: AuthModels;
  email: EmailAdapter;
  logger: Logger;
};

/**
 * Job handlers for the auth-jobs queue.
 *
 * Retry safety: each attempt issues a fresh code and deletes older unused
 * codes, so a retry after a partial failure leaves exactly one valid code.
 * If delivery succeeded but the job was not acknowledged, the user may get a
 * second email; only the newest code works.
 */
export function authJobHandlers(deps: ProcessorDeps) {
  const { config, models, email, logger } = deps;

  async function issueCode(userId: string, purpose: 'verify_email' | 'reset_password' | 'verify_phone') {
    const code = generateOtp();
    await models.Otp.deleteMany({ userId, purpose, consumedAt: null });
    await models.Otp.create({
      userId,
      purpose,
      codeHash: hashOtp(config.OTP_HASH_SECRET, code),
      expiresAt: new Date(Date.now() + config.OTP_TTL_MIN * 60_000),
    });
    return code;
  }

  async function deliver(message: Parameters<EmailAdapter['send']>[0]) {
    try {
      return await email.send(message);
    } catch (err) {
      if (err instanceof PermanentEmailError) throw new UnrecoverableError(err.message);
      throw err;
    }
  }

  return [
    handler(SendVerificationCodeJob, async ({ userId }) => {
      const user = await models.User.findById(userId).lean();
      if (!user || user.status !== 'active') return { skipped: 'user_unavailable' };
      if (user.emailVerifiedAt) return { skipped: 'already_verified' };
      if (!user.email) return { skipped: 'user_unavailable' };
      const code = await issueCode(userId, 'verify_email');
      const result = await deliver(verificationEmail(user.email, code, config.OTP_TTL_MIN));
      logger.info({ userId, adapter: result.adapter, delivered: result.delivered }, 'verification code issued');
      return result;
    }),

    handler(SendPasswordResetCodeJob, async ({ userId }) => {
      const user = await models.User.findById(userId).lean();
      if (!user || user.status !== 'active') return { skipped: 'user_unavailable' };
      if (!user.email) return { skipped: 'user_unavailable' };
      const code = await issueCode(userId, 'reset_password');
      const result = await deliver(passwordResetEmail(user.email, code, config.OTP_TTL_MIN));
      logger.info({ userId, adapter: result.adapter, delivered: result.delivered }, 'password reset code issued');
      return result;
    }),

    handler(SendPhoneCodeJob, async ({ userId }) => {
      const user = await models.User.findById(userId).lean();
      if (!user || user.status !== 'active' || !user.phone) return { skipped: 'user_unavailable' };
      if (twilioVerifyConfigured(config)) {
        try {
          await startPhoneVerification(config, user.phone);
          logger.info({ userId, adapter: 'twilio-verify', delivered: true }, 'phone verification code issued');
          return { adapter: 'twilio-verify', delivered: true };
        } catch (err) {
          if (config.NODE_ENV === 'production' || !config.ENABLE_DEV_MAILBOX) throw err;
          logger.warn({ userId, errName: (err as Error).name }, 'twilio could not send the phone code; using the development mailbox');
        }
      }
      // Development writes the code to the mailbox when Twilio is not configured.
      if (config.NODE_ENV === 'production' || !config.ENABLE_DEV_MAILBOX) {
        throw new UnrecoverableError('Phone verification is not configured');
      }
      const code = await issueCode(userId, 'verify_phone');
      await models.DevMail.create({
        to: user.phone,
        subject: 'FitZen phone verification code',
        text: `Your FitZen code is ${code}. It expires in ${config.OTP_TTL_MIN} minutes.`,
        kind: 'phone_verification_code',
      });
      logger.info({ userId, adapter: 'dev-mailbox', delivered: false }, 'phone verification code issued');
      return { adapter: 'dev-mailbox', delivered: false };
    }),

    handler(SendAccountExistsNoticeJob, async ({ userId }) => {
      const user = await models.User.findById(userId).lean();
      if (!user || user.status !== 'active') return { skipped: 'user_unavailable' };
      if (!user.email) return { skipped: 'user_unavailable' };
      const result = await deliver(accountExistsEmail(user.email));
      logger.info({ userId, adapter: result.adapter, delivered: result.delivered }, 'account exists notice issued');
      return result;
    }),
  ];
}
