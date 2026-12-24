import type { RouteEntry } from '../types/service.types';

/**
 * There is no workout microservice. Workout plans are part of GET /v1/ai/plan,
 * already registered in ai.routes.ts.
 */
export const WORKOUT_ROUTES: RouteEntry[] = [];
