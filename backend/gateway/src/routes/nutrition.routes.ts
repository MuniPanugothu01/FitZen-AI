import { ROUTES } from '@fitzen/contracts';
import type { RouteEntry } from '../types/service.types';

const n = ROUTES.nutrition;

export const NUTRITION_ROUTES: RouteEntry[] = [
  { method: 'GET', path: n.day, upstream: 'nutrition', auth: true },
  { method: 'POST', path: n.entries, upstream: 'nutrition', auth: true },
  { method: 'DELETE', path: n.entry, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.recent, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.history, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.favorites, upstream: 'nutrition', auth: true },
  { method: 'PUT', path: n.favorites, upstream: 'nutrition', auth: true },
  { method: 'DELETE', path: n.favorite, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.foodSearch, upstream: 'nutrition', auth: true },
];
