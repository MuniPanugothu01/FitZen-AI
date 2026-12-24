import { z } from 'zod';
import {
  BooleanStringSchema,
  CorsOriginsSchema,
  LogLevelSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  UpstashRedisEnvSchema,
  parseEnv,
} from '@fitzen/backend-shared';

const pem = (label: string) =>
  z
    .string()
    .min(1)
    .transform((value) => value.replace(/\\n/g, '\n').trim())
    .refine((value) => value.includes(`BEGIN ${label}`), `Must be a PEM ${label}`);

const schema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    LOG_LEVEL: LogLevelSchema,
    AUTH_HOST: z.string().default('127.0.0.1'),
    AUTH_PORT: PortSchema.default(4001),
    AUTH_WORKER_HEALTH_PORT: PortSchema.default(4011),
    AUTH_MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
    AUTH_MONGO_DB: z.string().regex(/^fitzen_auth(_[a-z0-9]+)?$/, 'Must be fitzen_auth or fitzen_auth_<suffix>').default('fitzen_auth'),
    ...UpstashRedisEnvSchema,
    JWT_PRIVATE_KEY: pem('PRIVATE KEY'),
    JWT_PUBLIC_KEY: pem('PUBLIC KEY'),
    JWT_ISSUER: z.string().default('fitzen-auth'),
    JWT_AUDIENCE: z.string().default('fitzen-api'),
    ACCESS_TOKEN_TTL_SEC: z.coerce.number().int().min(60).max(3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    INTERNAL_AUTH_SECRET: SecretSchema,
    OTP_HASH_SECRET: SecretSchema,
    OTP_TTL_MIN: z.coerce.number().int().min(2).max(30).default(10),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(10).default(5),
    RESET_TOKEN_TTL_MIN: z.coerce.number().int().min(5).max(60).default(15),
    EMAIL_PROVIDER: z.enum(['dev-mailbox', 'smtp']).default('dev-mailbox'),
    ENABLE_DEV_MAILBOX: BooleanStringSchema.default(false),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: PortSchema.default(587),
    SMTP_SECURE: BooleanStringSchema.default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    CORS_ORIGINS: CorsOriginsSchema,
    GOOGLE_WEB_CLIENT_ID: z.string().optional(),
    GOOGLE_ANDROID_CLIENT_ID: z.string().optional(),
    TWILIO_ACCOUNT_SID: z.string().regex(/^AC[0-9a-fA-F]{32}$/).optional(),
    TWILIO_AUTH_TOKEN: z.string().min(1).optional(),
    TWILIO_VERIFY_SERVICE_SID: z.string().regex(/^VA[0-9a-fA-F]{32}$/).optional(),
    TWILIO_VERIFY_BYPASS_ENABLED: BooleanStringSchema.default(false),
    TWILIO_VERIFY_BYPASS_CODE: z.string().regex(/^\d{6}$/).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.EMAIL_PROVIDER === 'smtp') {
      for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM'] as const) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'Required when EMAIL_PROVIDER=smtp' });
      }
    }
    const twilio = [env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN, env.TWILIO_VERIFY_SERVICE_SID];
    if (twilio.some(Boolean) && !twilio.every(Boolean)) {
      ctx.addIssue({
        code: 'custom',
        path: ['TWILIO_ACCOUNT_SID'],
        message: 'TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID must be set together',
      });
    }
    if (env.TWILIO_VERIFY_BYPASS_ENABLED && !env.TWILIO_VERIFY_BYPASS_CODE) {
      ctx.addIssue({ code: 'custom', path: ['TWILIO_VERIFY_BYPASS_CODE'], message: 'Required when TWILIO_VERIFY_BYPASS_ENABLED=true' });
    }
    if (env.NODE_ENV === 'production') {
      if (env.TWILIO_VERIFY_BYPASS_ENABLED) {
        ctx.addIssue({ code: 'custom', path: ['TWILIO_VERIFY_BYPASS_ENABLED'], message: 'Not allowed in production' });
      }
      if (env.EMAIL_PROVIDER === 'dev-mailbox') {
        ctx.addIssue({
          code: 'custom',
          path: ['EMAIL_PROVIDER'],
          message: 'dev-mailbox is not allowed in production; configure a real email provider',
        });
      }
      if (env.ENABLE_DEV_MAILBOX) {
        ctx.addIssue({ code: 'custom', path: ['ENABLE_DEV_MAILBOX'], message: 'Not allowed in production' });
      }
    }
  });

export type AuthConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'auth-service';
export const AUTH_QUEUE = 'auth-jobs';

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AuthConfig {
  return parseEnv(schema, source);
}
