import { UpstashRedisEnvSchema } from '@fitzen/backend-shared';

/** Upstash REST credentials. Rate limits and session revocation use this client. */
export const redisEnvSchema = {
  ...UpstashRedisEnvSchema,
};
