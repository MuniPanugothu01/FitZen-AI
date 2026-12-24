import { INTERNAL_AUTH_HEADER, signInternalToken } from '@fitzen/backend-shared';

export async function internalAuthHeader(
  secret: string,
  audience: string,
  identity: { userId?: string; sessionId?: string; requestId: string },
) {
  return {
    [INTERNAL_AUTH_HEADER]: await signInternalToken(secret, audience, identity),
  };
}
