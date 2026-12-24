import { z } from 'zod';
import { BooleanStringSchema, LogLevelSchema, NodeEnvSchema, PortSchema } from '@fitzen/backend-shared';

export const appEnvSchema = {
  NODE_ENV: NodeEnvSchema,
  LOG_LEVEL: LogLevelSchema,
  GATEWAY_HOST: z.string().default('0.0.0.0'),
  GATEWAY_PORT: PortSchema.default(8080),
  UPSTREAM_TIMEOUT_MS: z.coerce.number().int().min(500).max(30_000).default(8_000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
  ENABLE_DEV_ROUTES: BooleanStringSchema.default(false),
};
