import { Types } from 'mongoose';
import {
  AppError,
  consumeRateLimit,
  markSessionsRevoked,
  type Logger,
  type RedisClient,
} from '@fitzen/backend-shared';
import type { QueueProducer } from '@fitzen/backend-shared/queue';
import type {
  AuthSessionResponse,
  LoginRequest,
  PublicUser,
  RegisterRequest,
  PhoneOnlyRequest,
} from '@fitzen/contracts';
import type { AuthConfig } from './config';
import {
  emailRateKey,
  generateOtp,
  getDummyHash,
  hashOtp,
  hashPassword,
  passwordNeedsRehash,
  randomToken,
  safeEqualHex,
  sha256,
  verifyPassword,
} from './crypto';
import {
  SendAccountExistsNoticeJob,
  SendPasswordResetCodeJob,
  SendPhoneCodeJob,
  SendVerificationCodeJob,
  minuteBucket,
} from './jobs';
import { verifyGoogleIdToken } from './googleToken';
import { checkPhoneVerification, startPhoneVerification, twilioVerifyConfigured } from './twilioVerify';
import type { AuthModels, UserDoc } from './models';
import { newRefreshToken, parseRefreshToken, signAccessToken, type TokenSettings } from './tokens';

export type AuthDeps = {
  config: AuthConfig;
  models: AuthModels;
  redis: RedisClient;
  producer: QueueProducer;
  tokens: TokenSettings;
  logger: Logger;
};

type UserRecord = UserDoc & { _id: Types.ObjectId; createdAt: Date };
type OtpPurpose = 'verify_email' | 'reset_password' | 'verify_phone';

const SEND_COOLDOWN_SEC = 60;
const SENDS_PER_HOUR = 5;
const LOGIN_FAILURES_PER_15_MIN = 10;
const CODE_CHECKS_PER_15_MIN = 10;

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
const invalidCode = () => new AppError(400, 'INVALID_CODE', 'The code is invalid or has expired.');
const invalidRefresh = () =>
  new AppError(401, 'REFRESH_TOKEN_INVALID', 'Your session has ended. Please sign in again.');
const rateLimited = () =>
  new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please wait a few minutes and try again.');

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user._id.toHexString(),
    email: user.email ?? '',
    displayName: user.displayName,
    emailVerified: Boolean(user.emailVerifiedAt),
    createdAt: user.createdAt.toISOString(),
  };
}

export function createAuthService(deps: AuthDeps) {
  const { config, models, redis, producer, tokens, logger } = deps;
  const { User, Session, Otp, DevMail } = models;

  async function revokeInCache(sessionIds: string[]) {
    try {
      await markSessionsRevoked(redis, sessionIds, config.ACCESS_TOKEN_TTL_SEC);
    } catch (err) {
      // DB revocation already happened; access tokens then expire naturally.
      logger.error({ errName: (err as Error).name, count: sessionIds.length }, 'failed to cache session revocation');
    }
  }

  /**
   * Queues a code/notice email unless one was sent to this user in the last
   * minute or the hourly cap is reached. Silent when throttled so responses
   * stay identical.
   */
  async function queueEmail(
    kind: 'verify' | 'reset' | 'exists' | 'phone',
    userId: string,
  ): Promise<void> {
    const cooldown = await consumeRateLimit(redis, `send-cooldown:${kind}:${userId}`, 1, SEND_COOLDOWN_SEC);
    if (!cooldown.allowed) return;
    const hourly = await consumeRateLimit(redis, `send-hourly:${userId}`, SENDS_PER_HOUR, 3600);
    if (!hourly.allowed) return;
    const definition =
      kind === 'verify'
        ? SendVerificationCodeJob
        : kind === 'reset'
          ? SendPasswordResetCodeJob
          : kind === 'phone'
            ? SendPhoneCodeJob
            : SendAccountExistsNoticeJob;
    await producer.add(definition, { userId, bucket: minuteBucket() });
  }

  async function issueSession(user: UserRecord, userAgent: string | null): Promise<AuthSessionResponse> {
    const sessionId = new Types.ObjectId();
    const refresh = newRefreshToken(sessionId.toHexString());
    const now = new Date();
    const refreshExpiresAt = new Date(now.getTime() + config.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
    await Session.create({
      _id: sessionId,
      userId: user._id,
      currentTokenHash: refresh.hash,
      previousTokenHashes: [],
      userAgent: userAgent?.slice(0, 200) ?? null,
      lastUsedAt: now,
      expiresAt: refreshExpiresAt,
    });
    const access = await signAccessToken(tokens, user._id.toHexString(), sessionId.toHexString());
    return {
      user: toPublicUser(user),
      tokens: {
        accessToken: access.token,
        accessTokenExpiresAt: access.expiresAt.toISOString(),
        refreshToken: refresh.token,
        refreshTokenExpiresAt: refreshExpiresAt.toISOString(),
      },
    };
  }

  async function findUserByEmail(email: string) {
    return (await User.findOne({ email }).lean()) as UserRecord | null;
  }

  async function findUserByPhone(phone: string) {
    return (await User.findOne({ phone }).lean()) as UserRecord | null;
  }

  function phoneAuthEnabled() {
    return (
      twilioVerifyConfigured(config) ||
      (config.TWILIO_VERIFY_BYPASS_ENABLED && config.NODE_ENV !== 'production') ||
      (config.NODE_ENV !== 'production' && config.ENABLE_DEV_MAILBOX)
    );
  }

  function devPhoneMailbox() {
    return config.NODE_ENV !== 'production' && config.ENABLE_DEV_MAILBOX;
  }

  /** Local code used only when development cannot hand the SMS to Twilio. */
  async function issueDevPhoneCode(user: UserRecord) {
    const code = generateOtp();
    await Otp.deleteMany({ userId: user._id, purpose: 'verify_phone', consumedAt: null });
    await Otp.create({
      userId: user._id,
      purpose: 'verify_phone',
      codeHash: hashOtp(config.OTP_HASH_SECRET, code),
      expiresAt: new Date(Date.now() + config.OTP_TTL_MIN * 60_000),
    });
    if (!user.phone) return;
    await DevMail.create({
      to: user.phone,
      subject: 'FitZen phone verification code',
      text: `Your FitZen code is ${code}. It expires in ${config.OTP_TTL_MIN} minutes.`,
      kind: 'phone_verification_code',
    });
  }

  async function localPhoneCodePending(phone: string) {
    if (!devPhoneMailbox()) return false;
    const user = await findUserByPhone(phone);
    if (!user) return false;
    const latest = await Otp.findOne({
      userId: user._id,
      purpose: 'verify_phone',
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    }).lean();
    return Boolean(latest);
  }

  async function phoneSendAllowed(userId: string) {
    const cooldown = await consumeRateLimit(redis, `send-cooldown:phone:${userId}`, 1, SEND_COOLDOWN_SEC);
    if (!cooldown.allowed) return false;
    const hourly = await consumeRateLimit(redis, `send-hourly:${userId}`, SENDS_PER_HOUR, 3600);
    return hourly.allowed;
  }

  /**
   * Checks a code with a per-code attempt limit. The attempt counter is
   * incremented atomically before comparing so parallel guesses cannot exceed
   * the limit.
   */
  async function checkCode(email: string, purpose: OtpPurpose, code: string) {
    const throttle = await consumeRateLimit(
      redis,
      `code-check:${purpose}:${emailRateKey(email)}`,
      CODE_CHECKS_PER_15_MIN,
      900,
    );
    if (!throttle.allowed) throw rateLimited();

    const user = purpose === 'verify_phone' ? await findUserByPhone(email) : await findUserByEmail(email);
    const candidateHash = hashOtp(config.OTP_HASH_SECRET, code);
    if (!user) throw invalidCode();

    const latest = await Otp.findOne({ userId: user._id, purpose }).sort({ createdAt: -1 }).lean();
    if (!latest || latest.consumedAt || latest.expiresAt.getTime() <= Date.now()) throw invalidCode();
    if (latest.attempts >= config.OTP_MAX_ATTEMPTS) {
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many incorrect codes. Request a new code.');
    }
    const counted = await Otp.findOneAndUpdate(
      { _id: latest._id, consumedAt: null, attempts: { $lt: config.OTP_MAX_ATTEMPTS } },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    ).lean();
    if (!counted) {
      throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many incorrect codes. Request a new code.');
    }
    if (!safeEqualHex(counted.codeHash, candidateHash)) throw invalidCode();

    const consumed = await Otp.findOneAndUpdate(
      { _id: counted._id, consumedAt: null },
      { $set: { consumedAt: new Date() } },
      { returnDocument: 'after' },
    ).lean();
    if (!consumed) throw invalidCode();
    return { user, otp: consumed };
  }

  return {
    async register(input: RegisterRequest) {
      // Hash first, in every branch, so response time does not reveal whether the email exists.
      const passwordHash = await hashPassword(input.password);
      let user = await findUserByEmail(input.email);

      if (!user) {
        try {
          const created = await User.create({
            email: input.email,
            displayName: input.displayName,
            passwordHash,
          });
          user = created.toObject() as UserRecord;
        } catch (err) {
          if ((err as { code?: number }).code !== 11000) throw err;
          user = await findUserByEmail(input.email);
          if (!user) throw err;
        }
        await queueEmail('verify', user._id.toHexString());
      } else if (!user.emailVerifiedAt) {
        await User.updateOne(
          { _id: user._id, emailVerifiedAt: null },
          { $set: { passwordHash, displayName: input.displayName } },
        );
        await queueEmail('verify', user._id.toHexString());
      } else {
        await queueEmail('exists', user._id.toHexString());
      }
      return { status: 'verification_required' as const };
    },

    async resendVerification(email: string) {
      const user = await findUserByEmail(email);
      if (user && !user.emailVerifiedAt && user.status === 'active') {
        await queueEmail('verify', user._id.toHexString());
      }
      return { status: 'accepted' as const };
    },

    async verifyEmail(email: string, code: string, userAgent: string | null) {
      const { user } = await checkCode(email, 'verify_email', code);
      if (user.status !== 'active') throw invalidCode();
      const verifiedAt = user.emailVerifiedAt ?? new Date();
      await User.updateOne({ _id: user._id }, { $set: { emailVerifiedAt: verifiedAt } });
      return issueSession({ ...user, emailVerifiedAt: verifiedAt }, userAgent);
    },

    async login(input: LoginRequest, userAgent: string | null) {
      const failures = `login-fail:${emailRateKey(input.email)}`;
      const current = Number((await redis.get(`rl:${failures}`)) ?? 0);
      if (current >= LOGIN_FAILURES_PER_15_MIN) {
        logger.warn({ event: 'auth.login.locked_out' }, 'login blocked after repeated failures');
        throw rateLimited();
      }

      const user = await findUserByEmail(input.email);
      const ok = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), input.password);
      if (!user || !ok || user.status !== 'active') {
        await consumeRateLimit(redis, failures, LOGIN_FAILURES_PER_15_MIN, 900);
        // Same reason for every failure, so logs cannot be used to enumerate accounts.
        logger.warn({ event: 'auth.login.failed', reason: 'invalid_credentials' }, 'login failed');
        throw invalidCredentials();
      }
      if (passwordNeedsRehash(user.passwordHash)) {
        await User.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(input.password) } });
      }
      if (!user.emailVerifiedAt) {
        await queueEmail('verify', user._id.toHexString());
        throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email. We sent you a new code.');
      }
      await redis.del(`rl:${failures}`);
      const session = await issueSession(user, userAgent);
      logger.info({ event: 'auth.login.succeeded', userId: user._id.toHexString() }, 'login succeeded');
      return session;
    },

    async loginWithGoogle(idToken: string, userAgent: string | null) {
      const webClientId = config.GOOGLE_WEB_CLIENT_ID?.trim();
      if (!webClientId) {
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Google sign-in is not available yet.');
      }
      let identity;
      try {
        identity = await verifyGoogleIdToken(idToken, webClientId);
      } catch {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Google sign-in could not be verified.');
      }

      let user =
        ((await User.findOne({ googleId: identity.sub }).lean()) as UserRecord | null) ??
        (await findUserByEmail(identity.email));
      if (user && user.status !== 'active') {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Google sign-in could not be verified.');
      }
      if (!user) {
        try {
          const created = await User.create({
            email: identity.email,
            googleId: identity.sub,
            displayName: identity.name.slice(0, 60),
            passwordHash: await hashPassword(randomToken()),
            emailVerifiedAt: new Date(),
          });
          user = created.toObject() as UserRecord;
        } catch (err) {
          if ((err as { code?: number }).code !== 11000) throw err;
          user = (await findUserByEmail(identity.email)) ?? ((await User.findOne({ googleId: identity.sub }).lean()) as UserRecord | null);
          if (!user) throw err;
        }
      } else if (user.googleId !== identity.sub || !user.emailVerifiedAt) {
        await User.updateOne(
          { _id: user._id },
          { $set: { googleId: identity.sub, emailVerifiedAt: user.emailVerifiedAt ?? new Date() } },
        );
        user = { ...user, googleId: identity.sub, emailVerifiedAt: user.emailVerifiedAt ?? new Date() };
      }

      const session = await issueSession(user, userAgent);
      logger.info({ event: 'auth.google.succeeded', userId: user._id.toHexString() }, 'google login succeeded');
      return session;
    },

    async requestPhoneOtp(input: PhoneOnlyRequest) {
      if (!phoneAuthEnabled()) {
        throw new AppError(503, 'PHONE_AUTH_UNAVAILABLE', 'Phone sign-in is not available yet. Please continue with Google.');
      }
      let user = await findUserByPhone(input.phone);
      if (!user) {
        try {
          const created = await User.create({
            phone: input.phone,
            displayName: 'FitZen user',
            passwordHash: await hashPassword(randomToken()),
          });
          user = created.toObject() as UserRecord;
        } catch (err) {
          if ((err as { code?: number }).code !== 11000) throw err;
          user = await findUserByPhone(input.phone);
          if (!user) throw err;
        }
      }
      if (user.status === 'active') {
        if (twilioVerifyConfigured(config) && !config.TWILIO_VERIFY_BYPASS_ENABLED) {
          if (await phoneSendAllowed(user._id.toHexString())) {
            try {
              await startPhoneVerification(config, input.phone);
              await Otp.deleteMany({ userId: user._id, purpose: 'verify_phone', consumedAt: null });
            } catch (err) {
              if (!devPhoneMailbox()) throw err;
              logger.warn(
                { event: 'auth.phone.twilio_failed', userId: user._id.toHexString(), errName: (err as Error).name },
                'twilio could not send the phone code; using the development mailbox',
              );
              await issueDevPhoneCode(user);
            }
          }
        } else if (!config.TWILIO_VERIFY_BYPASS_ENABLED) {
          await queueEmail('phone', user._id.toHexString());
        }
      }
      return { status: 'accepted' as const };
    },

    async verifyPhoneOtp(phone: string, code: string, userAgent: string | null) {
      if (!phoneAuthEnabled()) {
        throw new AppError(503, 'PHONE_AUTH_UNAVAILABLE', 'Phone sign-in is not available yet. Please continue with Google.');
      }
      const bypass =
        config.TWILIO_VERIFY_BYPASS_ENABLED &&
        config.NODE_ENV !== 'production' &&
        code === config.TWILIO_VERIFY_BYPASS_CODE;
      let user: UserRecord;
      if (bypass) {
        const found = await findUserByPhone(phone);
        if (!found) throw invalidCode();
        user = found;
      } else if (await localPhoneCodePending(phone)) {
        user = (await checkCode(phone, 'verify_phone', code)).user;
      } else if (twilioVerifyConfigured(config)) {
        const throttle = await consumeRateLimit(redis, `code-check:verify_phone:${phone}`, CODE_CHECKS_PER_15_MIN, 900);
        if (!throttle.allowed) throw rateLimited();
        const found = await findUserByPhone(phone);
        if (!found || !(await checkPhoneVerification(config, phone, code))) throw invalidCode();
        user = found;
      } else {
        user = (await checkCode(phone, 'verify_phone', code)).user;
      }
      if (user.status !== 'active') throw invalidCode();
      const verifiedAt = user.phoneVerifiedAt ?? new Date();
      await User.updateOne({ _id: user._id }, { $set: { phoneVerifiedAt: verifiedAt } });
      return issueSession({ ...user, phoneVerifiedAt: verifiedAt }, userAgent);
    },

    /**
     * Rotates the refresh token. Presenting an already-rotated token is
     * treated as theft: the whole session is revoked.
     */
    async refresh(refreshToken: string) {
      const parsed = parseRefreshToken(refreshToken);
      if (!parsed) throw invalidRefresh();
      const session = await Session.findById(parsed.sessionId).lean();
      if (!session) throw invalidRefresh();
      if (session.revokedAt) {
        throw new AppError(401, 'SESSION_REVOKED', 'Your session has ended. Please sign in again.');
      }
      if (session.expiresAt.getTime() <= Date.now()) throw invalidRefresh();

      const next = newRefreshToken(parsed.sessionId);
      const rotated = await Session.findOneAndUpdate(
        { _id: session._id, currentTokenHash: parsed.hash, revokedAt: null },
        {
          $set: { currentTokenHash: next.hash, lastUsedAt: new Date() },
          $push: { previousTokenHashes: { $each: [parsed.hash], $slice: -10 } },
        },
        { returnDocument: 'after' },
      ).lean();

      if (!rotated) {
        const fresh = await Session.findById(session._id).lean();
        if (fresh?.previousTokenHashes.includes(parsed.hash)) {
          await Session.updateOne(
            { _id: session._id, revokedAt: null },
            { $set: { revokedAt: new Date(), revokedReason: 'refresh_reuse' } },
          );
          await revokeInCache([session._id.toHexString()]);
          logger.warn(
            { event: 'security.refresh_token_reuse', sessionId: session._id.toHexString(), userId: String(session.userId) },
            'refresh token reuse detected; session revoked',
          );
          throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Your session has ended. Please sign in again.');
        }
        throw invalidRefresh();
      }

      const user = (await User.findById(rotated.userId).lean()) as UserRecord | null;
      if (!user || user.status !== 'active') throw invalidRefresh();
      const access = await signAccessToken(tokens, user._id.toHexString(), parsed.sessionId);
      logger.info({ event: 'auth.token.refreshed', userId: user._id.toHexString(), sessionId: parsed.sessionId }, 'session refreshed');
      return {
        user: toPublicUser(user),
        tokens: {
          accessToken: access.token,
          accessTokenExpiresAt: access.expiresAt.toISOString(),
          refreshToken: next.token,
          refreshTokenExpiresAt: rotated.expiresAt.toISOString(),
        },
      };
    },

    async logout(userId: string, sessionId: string | undefined) {
      if (!sessionId || !Types.ObjectId.isValid(sessionId)) return;
      await Session.updateOne(
        { _id: sessionId, userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'logout' } },
      );
      await revokeInCache([sessionId]);
      logger.info({ event: 'auth.logout', userId, sessionId }, 'logged out');
    },

    async logoutAll(userId: string, reason: 'logout_all' | 'password_reset' = 'logout_all') {
      const active = await Session.find({ userId, revokedAt: null }, { _id: 1 }).lean();
      await Session.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: reason } },
      );
      await revokeInCache(active.map((s) => s._id.toHexString()));
      logger.info({ event: 'auth.sessions_revoked', userId, reason, count: active.length }, 'all sessions revoked');
    },

    async me(userId: string, sessionId: string | undefined) {
      const session = sessionId && Types.ObjectId.isValid(sessionId)
        ? await Session.findOne({ _id: sessionId, userId, revokedAt: null }, { _id: 1 }).lean()
        : null;
      if (!session) throw new AppError(401, 'SESSION_REVOKED', 'Your session has ended. Please sign in again.');
      const user = (await User.findById(userId).lean()) as UserRecord | null;
      if (!user || user.status !== 'active') throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
      return { user: toPublicUser(user) };
    },

    async listSessions(userId: string, currentSessionId: string | undefined) {
      const sessions = await Session.find({ userId, revokedAt: null, expiresAt: { $gt: new Date() } })
        .sort({ lastUsedAt: -1 })
        .limit(50)
        .lean();
      return {
        sessions: sessions.map((s) => ({
          id: s._id.toHexString(),
          createdAt: (s as unknown as { createdAt: Date }).createdAt.toISOString(),
          lastUsedAt: s.lastUsedAt.toISOString(),
          userAgent: s.userAgent ?? null,
          current: s._id.toHexString() === currentSessionId,
        })),
      };
    },

    /** Ownership is part of the filter, so another user's session id is simply "not found". */
    async revokeSession(userId: string, sessionId: string) {
      if (!Types.ObjectId.isValid(sessionId)) throw new AppError(404, 'NOT_FOUND', 'Session not found.');
      const result = await Session.updateOne(
        { _id: sessionId, userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'user_revoked' } },
      );
      if (result.matchedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Session not found.');
      await revokeInCache([sessionId]);
    },

    async forgotPassword(email: string) {
      const user = await findUserByEmail(email);
      if (user && user.status === 'active') await queueEmail('reset', user._id.toHexString());
      return { status: 'accepted' as const };
    },

    async verifyResetCode(email: string, code: string) {
      const { otp } = await checkCode(email, 'reset_password', code);
      const resetToken = randomToken(32);
      const expiresAt = new Date(Date.now() + config.RESET_TOKEN_TTL_MIN * 60_000);
      await Otp.updateOne(
        { _id: otp._id },
        { $set: { resetTokenHash: sha256(resetToken), resetTokenExpiresAt: expiresAt } },
      );
      return { resetToken, expiresAt: expiresAt.toISOString() };
    },

    /** Single-use: the token is claimed atomically before the password changes. */
    async resetPassword(resetToken: string, password: string) {
      const claimed = await Otp.findOneAndUpdate(
        {
          resetTokenHash: sha256(resetToken),
          purpose: 'reset_password',
          resetUsedAt: null,
          resetTokenExpiresAt: { $gt: new Date() },
        },
        { $set: { resetUsedAt: new Date() } },
        { returnDocument: 'after' },
      ).lean();
      if (!claimed) throw new AppError(400, 'INVALID_CODE', 'This reset link has expired. Please start again.');

      const passwordHash = await hashPassword(password);
      const now = new Date();
      const user = await User.findOneAndUpdate(
        { _id: claimed.userId, status: 'active' },
        { $set: { passwordHash, passwordChangedAt: now } },
        { returnDocument: 'after' },
      ).lean();
      if (!user) throw new AppError(400, 'INVALID_CODE', 'This reset link has expired. Please start again.');
      // Receiving the reset code proves ownership of the email address.
      if (!user.emailVerifiedAt) await User.updateOne({ _id: user._id }, { $set: { emailVerifiedAt: now } });
      logger.info({ event: 'auth.password_reset.completed', userId: user._id.toHexString() }, 'password reset');
      await this.logoutAll(user._id.toHexString(), 'password_reset');
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
