import { ROUTES } from '@fitzen/contracts';
import type { RouteEntry } from '../types/service.types';

const LIVE_AI_TIMEOUT_MS = 30_000;

export const AI_ROUTES: RouteEntry[] = [
  { method: 'GET', path: ROUTES.ai.plan, upstream: 'ai', auth: true },
  { method: 'POST', path: ROUTES.ai.regeneratePlan, upstream: 'ai', auth: true, sensitive: true },
  { method: 'GET', path: ROUTES.ai.planImage, upstream: 'ai', auth: true },
  { method: 'POST', path: ROUTES.ai.foodEstimate, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },
  { method: 'POST', path: ROUTES.ai.foodSuggest, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },
  { method: 'GET', path: ROUTES.ai.foodPhoto, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },
  { method: 'POST', path: ROUTES.ai.helpChat, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },
];
