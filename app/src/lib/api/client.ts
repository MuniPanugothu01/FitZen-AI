import {
  AuthSessionResponseSchema,
  ROUTES,
  type AuthSessionResponse,
  type ErrorCode,
} from '@fitzen/contracts';
import { REQUEST_TIMEOUT_MS, getApiBaseUrl } from './config';
import { ApiError, kindForStatus, type ApiErrorDetail } from './errors';
import { session } from './session';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RequestOptions = {
  method?: Method;
  body?: unknown;
  /** Sends the access token, refreshing it first if needed. */
  auth?: boolean;
  headers?: Record<string, string>;
  timeoutMs?: number;
};

type ErrorBody = { error?: { code?: ErrorCode; message?: string; details?: ApiErrorDetail[]; requestId?: string } };

async function send(path: string, options: RequestOptions, accessToken: string | null): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${getApiBaseUrl()}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new ApiError('timeout', 'The request timed out.');
    }
    throw new ApiError('network', 'Network request failed.');
  } finally {
    clearTimeout(timer);
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorBody = {};
  try {
    body = (await response.json()) as ErrorBody;
  } catch {
    // Non-JSON error body.
  }
  const retryAfter = Number(response.headers.get('retry-after'));
  return new ApiError(
    kindForStatus(response.status),
    body.error?.message ?? `Request failed (${response.status}).`,
    response.status,
    body.error?.code ?? null,
    body.error?.details ?? [],
    body.error?.requestId ?? response.headers.get('x-request-id'),
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  );
}

let refreshInFlight: Promise<string> | null = null;

/**
 * Exchanges the stored refresh token for a new pair. Concurrent callers share
 * one request (refresh tokens rotate, so parallel refreshes would trip reuse
 * detection). A rejected refresh ends the session; network failures do not.
 */
export function refreshSession(): Promise<string> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const refreshToken = session.refreshToken;
    if (!refreshToken) throw new ApiError('unauthenticated', 'Not signed in.', 401, 'UNAUTHENTICATED');
    const response = await send(ROUTES.auth.refresh, { method: 'POST', body: { refreshToken } }, null);
    if (!response.ok) {
      const error = await toApiError(response);
      if (response.status === 401) await session.clear();
      throw error;
    }
    const data: AuthSessionResponse = AuthSessionResponseSchema.parse(await response.json());
    await session.set(data);
    return data.tokens.accessToken;
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function accessTokenForRequest(): Promise<string> {
  return session.usableAccessToken ?? refreshSession();
}

/**
 * A valid access token for requests the client cannot make itself (for
 * example authenticated image loads), refreshing first if needed.
 */
export function getAccessToken(): Promise<string> {
  return accessTokenForRequest();
}

/**
 * Calls the gateway. Authenticated calls refresh an expired access token and
 * retry once if the gateway reports TOKEN_EXPIRED (the request never reached
 * a service, so the retry is safe).
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let token = options.auth ? await accessTokenForRequest() : null;
  let response = await send(path, options, token);

  if (options.auth && response.status === 401) {
    const error = await toApiError(response);
    if (error.code !== 'TOKEN_EXPIRED') {
      if (error.code === 'SESSION_REVOKED' || error.code === 'UNAUTHENTICATED') await session.clear();
      throw error;
    }
    token = await refreshSession();
    response = await send(path, options, token);
  }

  if (!response.ok) {
    const error = await toApiError(response);
    if (options.auth && response.status === 401) await session.clear();
    throw error;
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
