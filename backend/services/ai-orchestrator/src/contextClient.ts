import { AiUserContextSchema, INTERNAL_ROUTES, REQUEST_ID_HEADER, type AiContextPurpose, type AiUserContext } from '@fitzen/contracts';
import { SERVICE_AUTH_HEADER, signServiceToken, traceHeaders, type Logger } from '@fitzen/backend-shared';
import { AI_CONTEXT_AUTH } from './config';
import { traceTool } from './telemetry';

export class ContextError extends Error {
  constructor(
    readonly kind: 'not_found' | 'unauthorized' | 'unavailable' | 'invalid',
    message: string,
  ) {
    super(message);
    this.name = 'ContextError';
  }
}

export interface ContextClient {
  getPlanContext(userId: string, requestId: string, purpose?: AiContextPurpose): Promise<AiUserContext>;
}

/**
 * User Context Builder: the orchestrator's only source of user data. Calls the
 * profile-service internal API with a 60-second token scoped to one user and
 * one read permission. No database access from the AI layer.
 */
export function createContextClient(options: {
  baseUrl: string;
  secret: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  logger?: Logger;
}): ContextClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  async function fetchContext(userId: string, requestId: string, purpose: AiContextPurpose) {
    const token = await signServiceToken(options.secret, { ...AI_CONTEXT_AUTH, userId, requestId });
    const url = new URL(INTERNAL_ROUTES.profile.aiContext.replace(':userId', encodeURIComponent(userId)), options.baseUrl);
    url.searchParams.set('purpose', purpose);
    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: { ...traceHeaders(), [SERVICE_AUTH_HEADER]: token, [REQUEST_ID_HEADER]: requestId },
        signal: AbortSignal.timeout(options.timeoutMs),
      });
    } catch {
      throw new ContextError('unavailable', 'Profile service unreachable');
    }
    if (response.status === 404) throw new ContextError('not_found', 'Profile not found');
    if (response.status === 401 || response.status === 403) throw new ContextError('unauthorized', 'Context request rejected');
    if (!response.ok) throw new ContextError('unavailable', `Profile service returned ${response.status}`);
    const parsed = AiUserContextSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success || parsed.data.userId !== userId) throw new ContextError('invalid', 'Unexpected context payload');
    return parsed.data;
  }
  return {
    async getPlanContext(userId, requestId, purpose = 'plan_generation') {
      if (!options.logger) return fetchContext(userId, requestId, purpose);
      return traceTool(options.logger, 'profile.ai_context', () => fetchContext(userId, requestId, purpose), { purpose });
    },
  };
}
