import { z } from 'zod';

/** Gateway only checks that mutating JSON bodies are objects; services own field rules. */
export const jsonObjectSchema = z.record(z.string(), z.unknown());
