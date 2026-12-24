import type { RequestHandler } from 'express';
import { AppError } from '@fitzen/backend-shared';
import { jsonObjectSchema } from '../schemas/request.schema';

export const validateJsonObjectBody: RequestHandler = (req, _res, next) => {
  if (req.method === 'GET' || req.method === 'DELETE' || req.body === undefined) return next();
  if (!jsonObjectSchema.safeParse(req.body).success) {
    return next(new AppError(400, 'VALIDATION_FAILED', 'Malformed JSON body.'));
  }
  return next();
};
