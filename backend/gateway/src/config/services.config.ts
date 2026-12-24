import { z } from 'zod';

export const servicesEnvSchema = {
  AUTH_SERVICE_URL: z.url().default('http://127.0.0.1:4001'),
  PROFILE_SERVICE_URL: z.url().default('http://127.0.0.1:4002'),
  AI_ORCHESTRATOR_URL: z.url().default('http://127.0.0.1:4003'),
  SOCIAL_SERVICE_URL: z.url().default('http://127.0.0.1:4004'),
  NUTRITION_SERVICE_URL: z.url().default('http://127.0.0.1:4005'),
  MEDIA_SERVICE_URL: z.url().default('http://127.0.0.1:4006'),
};
