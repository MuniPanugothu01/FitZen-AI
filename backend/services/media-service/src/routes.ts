import { Router, type Response } from 'express';
import { INTERNAL_ROUTES, ROUTES } from '@fitzen/contracts';
import { getContext, requireServiceAuth, requireUser } from '@fitzen/backend-shared';
import { INTERNAL_AUDIENCE, MEDIA_ACCESS_ISSUER, MEDIA_ACCESS_SCOPE, type MediaConfig } from './config';
import type { MediaService } from './mediaService';

const userIdOf = (res: Response) => getContext(res).userId as string;
const param = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export function mediaRoutes(service: MediaService): Router {
  const r = Router();
  r.use(requireUser);
  const m = ROUTES.media;

  r.post(m.uploadIntents, async (req, res) => {
    res.status(201).json(await service.createIntent(userIdOf(res), req.body));
  });
  r.post(m.confirmUpload, async (req, res) => {
    res.json(await service.confirm(userIdOf(res), req.body));
  });
  r.get(m.list, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await service.list(userIdOf(res), req.query));
  });
  r.get(m.access, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await service.access(userIdOf(res), param(req.params.mediaId)));
  });
  r.get(m.item, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await service.get(userIdOf(res), param(req.params.mediaId)));
  });
  r.delete(m.item, async (req, res) => {
    await service.remove(userIdOf(res), param(req.params.mediaId));
    res.status(204).end();
  });
  return r;
}

export function internalMediaRoutes(service: MediaService, config: MediaConfig): Router {
  const r = Router();
  r.get(
    INTERNAL_ROUTES.media.access,
    requireServiceAuth({
      secret: config.MEDIA_ACCESS_SECRET,
      issuer: MEDIA_ACCESS_ISSUER,
      audience: INTERNAL_AUDIENCE,
      scope: MEDIA_ACCESS_SCOPE,
    }),
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json(await service.accessForAi(param(req.params.userId), param(req.params.mediaId)));
    },
  );
  r.delete(
    INTERNAL_ROUTES.media.purge,
    requireServiceAuth({
      secret: config.MEDIA_ACCESS_SECRET,
      issuer: MEDIA_ACCESS_ISSUER,
      audience: INTERNAL_AUDIENCE,
      scope: 'media:purge',
    }),
    async (req, res) => {
      res.json(await service.purgeUser(param(req.params.userId)));
    },
  );
  return r;
}
