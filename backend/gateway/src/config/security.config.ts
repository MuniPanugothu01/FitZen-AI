import { z } from 'zod';
import { SecretSchema } from '@fitzen/backend-shared';

export const securityEnvSchema = {
  JWT_PUBLIC_KEY: z
    .string()
    .min(1)
    .transform((value) => value.replace(/\\n/g, '\n').trim())
    .refine((value) => value.includes('BEGIN PUBLIC KEY'), 'Must be a PEM public key'),
  JWT_ISSUER: z.string().default('fitzen-auth'),
  JWT_AUDIENCE: z.string().default('fitzen-api'),
  INTERNAL_AUTH_SECRET: SecretSchema,
};
