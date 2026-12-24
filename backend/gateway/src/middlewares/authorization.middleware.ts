import type { RequestHandler } from 'express';
import { AppError, getContext } from '@fitzen/backend-shared';

/** Ownership always comes from the verified token, never from body or query userId. */
export const requireAuthenticatedUser: RequestHandler = (_req, res, next) => {
  if (!getContext(res).userId) {
    return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
  }
  return next();
};
