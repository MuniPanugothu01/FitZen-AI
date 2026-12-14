import { Router } from 'express';
import { INTERNAL_ROUTES } from '@fitzen/contracts';
import { requireServiceAuth } from '@fitzen/backend-shared';
import { AI_CONTEXT_AUTH } from './config';
import type { ProfileService } from './profileService';

/** Service-to-service routes. Not reachable through the gateway. */
export function internalRoutes(service: ProfileService, aiContextSecret: string): Router {
  const r = Router();
  r.get(
    INTERNAL_ROUTES.profile.aiContext,
    requireServiceAuth({ secret: aiContextSecret, ...AI_CONTEXT_AUTH }),
    async (req, res) => {
      res.json(await service.getAiContext(req.params.userId as string, req.query.purpose));
    },
  );
  return r;
}
