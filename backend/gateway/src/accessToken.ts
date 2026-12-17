import { errors, importSPKI, jwtVerify, type CryptoKey } from 'jose';
import type { RequestHandler } from 'express';
import type { RedisClient } from '@fitzen/backend-shared';
import { AccessTokenClaimsSchema } from '@fitzen/contracts';
import { AppError, getContext, isSessionRevoked, type Logger } from '@fitzen/backend-shared';

export type AccessTokenVerifier = {
  publicKey: CryptoKey;
  issuer: string;
  audience: string;
};

export async function createVerifier(publicPem: string, issuer: string, audience: string): Promise<AccessTokenVerifier> {
  return { publicKey: await importSPKI(publicPem, 'EdDSA'), issuer, audience };
}

/**
 * Verifies `Authorization: Bearer <jwt>` with a pinned algorithm, issuer and
 * audience, then checks the session revocation list. Revocation lookups fail
 * closed: without Redis the gateway cannot tell whether a session was revoked.
 */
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
