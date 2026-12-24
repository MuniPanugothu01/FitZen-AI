import { z } from 'zod';

export const requestIdSchema = z.string().regex(/^[A-Za-z0-9._-]{8,64}$/);
