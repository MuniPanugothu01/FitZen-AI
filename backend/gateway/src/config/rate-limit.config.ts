import { z } from 'zod';

export const rateLimitEnvSchema = {
  RATE_LIMIT_IP_PER_MIN: z.coerce.number().int().min(10).default(300),
  RATE_LIMIT_AUTH_IP_PER_MIN: z.coerce.number().int().min(3).default(30),
  RATE_LIMIT_USER_PER_MIN: z.coerce.number().int().min(10).default(120),
};
