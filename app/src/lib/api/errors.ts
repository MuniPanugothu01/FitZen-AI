import type { ErrorCode } from '@fitzen/contracts';

export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'unauthenticated'
  | 'forbidden'
  | 'validation'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'server'
  | 'unknown';

export type ApiErrorDetail = { path: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status: number | null = null,
    readonly code: ErrorCode | null = null,
    readonly details: ApiErrorDetail[] = [],
    readonly requestId: string | null = null,
    readonly retryAfterSec: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function kindForStatus(status: number): ApiErrorKind {
  if (status === 400 || status === 422) return 'validation';
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  return 'unknown';
}

/** A short message that is safe and useful to show in the UI. */
export function describeApiError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  switch (error.kind) {
    case 'network':
      return "Can't reach FitZen right now. Check your connection and try again.";
    case 'timeout':
      return 'The server took too long to respond. Please try again.';
    case 'rate_limited':
      return error.retryAfterSec
        ? `Too many attempts. Try again in ${Math.ceil(error.retryAfterSec / 60)} min.`
        : 'Too many attempts. Please wait a moment and try again.';
    case 'server':
      // Prefer the server's message when it is specific (e.g. photo upload down).
      return error.message && !/^Request failed \(\d+\)\.$/.test(error.message)
        ? error.message
        : 'FitZen is having trouble right now. Please try again shortly.';
    case 'validation':
      return error.details[0]?.message ?? error.message;
    default:
      return error.message || 'Something went wrong. Please try again.';
  }
}
