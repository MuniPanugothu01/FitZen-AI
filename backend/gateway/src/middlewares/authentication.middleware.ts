import { errors, jwtVerify } from 'jose';
import type { RequestHandler } from 'express';
import type { RedisClient } from '@fitzen/backend-shared';
import { AccessTokenClaimsSchema } from '@fitzen/contracts';
import { AppError, getContext, isSessionRevoked, type Logger } from '@fitzen/backend-shared';
import type { AccessTokenVerifier } from '../lib/security/token-verifier';

export function requireAccessToken(verifier: AccessTokenVerifier, redis: RedisClient, logger: Logger): RequestHandler {
  return async (req, res, next) => {
    const header = req.header('authorization') ?? '';
    const match = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(header);
    if (!match) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    }

    let claims;
    try {
      const { payload } = await jwtVerify(match[1], verifier.publicKey, {
        issuer: verifier.issuer,
        audience: verifier.audience,
        algorithms: ['EdDSA'],
        requiredClaims: ['sub', 'sid', 'exp', 'iat'],
        clockTolerance: 5,
      });
      claims = AccessTokenClaimsSchema.parse(payload);
    } catch (err) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      if (err instanceof errors.JWTExpired) {
        return next(new AppError(401, 'TOKEN_EXPIRED', 'Your session expired. Please refresh.'));
      }
      return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    }

    try {
      if (await isSessionRevoked(redis, claims.sid)) {
        return next(new AppError(401, 'SESSION_REVOKED', 'Your session has ended. Please sign in again.'));
      }
    } catch (err) {
      logger.error({ errName: (err as Error).name }, 'revocation check unavailable');
      return next(new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable.'));
    }

    const ctx = getContext(res);
    ctx.userId = claims.sub;
    ctx.sessionId = claims.sid;
    return next();
  };
}
