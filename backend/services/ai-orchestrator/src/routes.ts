import { Router } from 'express';
import { ROUTES } from '@fitzen/contracts';
import { getContext, requireUser } from '@fitzen/backend-shared';
import type { FoodPhotoService } from './foodPhotoService';
import type { FoodService } from './foodService';
import type { HelpService } from './helpService';
import type { PlanService } from './planService';

/** User identity comes only from the verified gateway token; bodies are ignored. */
export function planRoutes(service: PlanService) {
  const router = Router();
  router.get(ROUTES.ai.plan, requireUser, async (_req, res) => {
    const ctx = getContext(res);
    res.json(await service.getStatus(ctx.userId!, ctx.correlationId));
  });
  router.post(ROUTES.ai.regeneratePlan, requireUser, async (_req, res) => {
    const ctx = getContext(res);
    res.status(202).json(await service.regenerate(ctx.userId!, ctx.correlationId));
  });
  router.get(ROUTES.ai.planImage, requireUser, async (req, res) => {
    const image = await service.getImage(getContext(res).userId!, String(req.params.imageId));
    // Image ids are never reused, so the bytes behind a URL never change.
    res.setHeader('content-type', image.mimeType);
    res.setHeader('cache-control', 'private, max-age=31536000, immutable');
    res.send(image.data);
  });
  return router;
}

export function foodRoutes(service: FoodService, photos: FoodPhotoService) {
  const router = Router();
  router.get(ROUTES.ai.foodPhoto, requireUser, async (req, res) => {
    const ctx = getContext(res);
    const photo = await photos.get(ctx.userId!, req.query.name, ctx.correlationId);
    res.setHeader('content-type', photo.mimeType);
    res.setHeader('cache-control', 'private, max-age=604800');
    res.send(photo.data);
  });
  router.post(ROUTES.ai.foodEstimate, requireUser, async (req, res) => {
    const ctx = getContext(res);
    res.setHeader('cache-control', 'no-store');
    res.json(await service.estimate(ctx.userId!, req.body, ctx.correlationId));
  });
  router.post(ROUTES.ai.foodSuggest, requireUser, async (req, res) => {
    const ctx = getContext(res);
    res.setHeader('cache-control', 'no-store');
    res.json(await service.suggest(ctx.userId!, req.body, ctx.correlationId));
  });
  return router;
}

export function helpRoutes(service: HelpService) {
  const router = Router();
  router.post(ROUTES.ai.helpChat, requireUser, async (req, res) => {
    const ctx = getContext(res);
    res.setHeader('cache-control', 'no-store');
    res.json(await service.chat(ctx.userId!, req.body, ctx.correlationId));
  });
  return router;
}
