import { z } from 'zod';
import { IsoDateTimeSchema } from './common';

export const OTP_LENGTH = 6;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Please enter a valid email address.'));

export const NewPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH);

export const OtpCodeSchema = z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), 'Invalid code');

export const RegisterRequestSchema = z.strictObject({
  displayName: z.string().trim().min(2).max(60),
  email: EmailSchema,
  password: NewPasswordSchema,
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

/** Identical for new and existing emails (account-enumeration protection). */
export const RegisterResponseSchema = z.object({
  status: z.literal('verification_required'),
});

export const VerifyEmailRequestSchema = z.strictObject({
  email: EmailSchema,
  code: OtpCodeSchema,
});

export const EmailOnlyRequestSchema = z.strictObject({ email: EmailSchema });

/** E.164 phone number, for example +919876543210. */
export const PhoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Please enter a valid phone number.');

export const PhoneOnlyRequestSchema = z.strictObject({ phone: PhoneSchema });
export type PhoneOnlyRequest = z.infer<typeof PhoneOnlyRequestSchema>;

export const VerifyPhoneRequestSchema = z.strictObject({
  phone: PhoneSchema,
  code: OtpCodeSchema,
});

export const LoginRequestSchema = z.strictObject({
  email: EmailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export const GoogleLoginRequestSchema = z.strictObject({
  idToken: z.string().min(20).max(4096),
});
export type GoogleLoginRequest = z.infer<typeof GoogleLoginRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RefreshRequestSchema = z.strictObject({
  refreshToken: z.string().min(20).max(512),
});

export const VerifyResetCodeResponseSchema = z.object({
  resetToken: z.string(),
  expiresAt: IsoDateTimeSchema,
});

export const ResetPasswordRequestSchema = z.strictObject({
  resetToken: z.string().min(20).max(512),
  password: NewPasswordSchema,
});

export const AcceptedResponseSchema = z.object({ status: z.literal('accepted') });

export const PublicUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  emailVerified: z.boolean(),
  createdAt: IsoDateTimeSchema,
});
export type PublicUser = z.infer<typeof PublicUserSchema>;

export const TokenPairSchema = z.object({
  accessToken: z.string(),
  accessTokenExpiresAt: IsoDateTimeSchema,
  refreshToken: z.string(),
  refreshTokenExpiresAt: IsoDateTimeSchema,
});
export type TokenPair = z.infer<typeof TokenPairSchema>;

export const AuthSessionResponseSchema = z.object({
  user: PublicUserSchema,
  tokens: TokenPairSchema,
});
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const MeResponseSchema = z.object({ user: PublicUserSchema });

export const SessionSummarySchema = z.object({
  id: z.string(),
  createdAt: IsoDateTimeSchema,
  lastUsedAt: IsoDateTimeSchema,
  userAgent: z.string().nullable(),
  current: z.boolean(),
});
export const SessionsResponseSchema = z.object({ sessions: z.array(SessionSummarySchema) });

/** Claims carried by access tokens issued by the auth service. */
export const AccessTokenClaimsSchema = z.object({
  sub: z.string(),
  sid: z.string(),
  ver: z.literal(1),
});
export type AccessTokenClaims = z.infer<typeof AccessTokenClaimsSchema>;
