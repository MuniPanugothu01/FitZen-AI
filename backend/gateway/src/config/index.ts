import { z } from 'zod';
import { parseEnv } from '@fitzen/backend-shared';
import { appEnvSchema } from './app.config';
import { corsEnvSchema } from './cors.config';
import { rateLimitEnvSchema } from './rate-limit.config';
import { redisEnvSchema } from './redis.config';
import { securityEnvSchema } from './security.config';
import { servicesEnvSchema } from './services.config';

const schema = z
  .object({
    ...appEnvSchema,
    ...corsEnvSchema,
    ...rateLimitEnvSchema,
    ...redisEnvSchema,
    ...securityEnvSchema,
    ...servicesEnvSchema,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.ENABLE_DEV_ROUTES) {
      ctx.addIssue({ code: 'custom', path: ['ENABLE_DEV_ROUTES'], message: 'Not allowed in production' });
    }
  });

export type GatewayConfig = z.infer<typeof schema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): GatewayConfig {
  return parseEnv(schema, source);
}
