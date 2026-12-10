import type { RequestHandler } from 'express';
import { SignJWT, jwtVerify } from 'jose';
import { AppError } from './errors';
import { getContext } from './http';

export const INTERNAL_AUTH_HEADER = 'x-internal-auth';
/** Set on responses rejected for bad internal credentials (a deployment fault, not a user error). */
export const INTERNAL_AUTH_ERROR_HEADER = 'x-internal-auth-error';
const ISSUER = 'fitzen-gateway';
const ALGORITHM = 'HS256';
const TTL_SECONDS = 60;

const keyFor = (secret: string) => new TextEncoder().encode(secret);

export type InternalIdentity = {
  userId?: string;
  sessionId?: string;
  requestId: string;
};

/**
 * Short-lived token the gateway attaches to every upstream call. Services
 * accept user identity only from a verified internal token.
 */
export async function signInternalToken(
  secret: string,
  audience: string,
  identity: InternalIdentity,
): Promise<string> {
  const jwt = new SignJWT({
    rid: identity.requestId,
    ...(identity.sessionId ? { sid: identity.sessionId } : {}),
  })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuer(ISSUER)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(`${TTL_SECONDS}s`);
  if (identity.userId) jwt.setSubject(identity.userId);
  return jwt.sign(keyFor(secret));
}

export async function verifyInternalToken(secret: string, audience: string, token: string) {
  const { payload } = await jwtVerify(token, keyFor(secret), {
    issuer: ISSUER,
    audience,
    algorithms: [ALGORITHM],
    maxTokenAge: `${TTL_SECONDS}s`,
  });
  return {
    userId: typeof payload.sub === 'string' ? payload.sub : undefined,
    sessionId: typeof payload.sid === 'string' ? payload.sid : undefined,
  };
}

/** Rejects any request that did not come through the gateway. */
export function requireInternalAuth(options: { secret: string; audience: string }): RequestHandler {
  return async (req, res, next) => {
    const token = req.header(INTERNAL_AUTH_HEADER);
    if (!token) {
      res.setHeader(INTERNAL_AUTH_ERROR_HEADER, '1');
      next(new AppError(401, 'UNAUTHENTICATED', 'Missing internal credentials.'));
      return;
    }
    try {
      const identity = await verifyInternalToken(options.secret, options.audience, token);
      const ctx = getContext(res);
      ctx.userId = identity.userId;
      ctx.sessionId = identity.sessionId;
      next();
    } catch {
      res.setHeader(INTERNAL_AUTH_ERROR_HEADER, '1');
      next(new AppError(401, 'UNAUTHENTICATED', 'Invalid internal credentials.'));
    }
  };
}

/** Requires an authenticated end user on an internally authenticated request. */
export const requireUser: RequestHandler = (_req, res, next) => {
  const ctx = getContext(res);
  if (!ctx?.userId) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    return;
  }
  next();
};
