import { Router, type Response } from 'express';
import { IDEMPOTENCY_KEY_HEADER, IdempotencyKeySchema, ROUTES } from '@fitzen/contracts';
import { AppError, getContext, requireUser } from '@fitzen/backend-shared';
import type { NutritionService } from './nutritionService';

const userIdOf = (res: Response) => getContext(res).userId as string;
const param = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';
const query = (value: unknown) => (typeof value === 'string' ? value : undefined);

export function nutritionRoutes(service: NutritionService): Router {
  const r = Router();
  r.use(requireUser);
  r.use((_req, res, next) => {
    // Food logs are personal; never let an intermediary cache them.
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  const n = ROUTES.nutrition;

  r.get(n.day, async (req, res) => {
    res.json(await service.day(userIdOf(res), query(req.query.date)));
  });

  r.post(n.entries, async (req, res) => {
    const key = IdempotencyKeySchema.safeParse(req.header(IDEMPOTENCY_KEY_HEADER));
    if (!key.success) {
      throw new AppError(400, 'VALIDATION_FAILED', 'A valid Idempotency-Key header is required.', [
        { path: IDEMPOTENCY_KEY_HEADER, message: 'Expected 16-128 characters: letters, digits, "-" or "_"' },
      ]);
    }
    const result = await service.addEntry(userIdOf(res), key.data, req.body);
    if (result.status === 200) res.setHeader('Idempotent-Replayed', 'true');
    res.status(result.status).json(result.entry);
  });

  r.delete(n.entry, async (req, res) => {
    await service.deleteEntry(userIdOf(res), param(req.params.entryId));
    res.status(204).end();
  });

  r.get(n.recent, async (req, res) => {
    res.json(await service.recent(userIdOf(res), query(req.query.kind)));
  });

  r.get(n.history, async (req, res) => {
    res.json(await service.history(userIdOf(res), query(req.query.kind), query(req.query.cursor)));
  });

  r.get(n.favorites, async (req, res) => {
    res.json(await service.favorites(userIdOf(res), query(req.query.kind)));
  });

  r.put(n.favorites, async (req, res) => {
    res.json(await service.like(userIdOf(res), req.body));
  });

  r.delete(n.favorite, async (req, res) => {
    await service.unlike(userIdOf(res), param(req.params.key));
    res.status(204).end();
  });

  r.get(n.foodSearch, async (req, res) => {
    res.json(await service.searchFoods(query(req.query.q)));
  });

  return r;
}
