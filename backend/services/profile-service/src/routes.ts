import { Router, type Response } from 'express';
import { IDEMPOTENCY_KEY_HEADER, IdempotencyKeySchema, ROUTES } from '@fitzen/contracts';
import { AppError, getContext, requireUser } from '@fitzen/backend-shared';
import type { ProfileService } from './profileService';

const userIdOf = (res: Response) => getContext(res).userId as string;

export function profileRoutes(service: ProfileService): Router {
  const r = Router();
  r.use(requireUser);

  r.put(ROUTES.onboarding.submit, async (req, res) => {
    const key = IdempotencyKeySchema.safeParse(req.header(IDEMPOTENCY_KEY_HEADER));
    if (!key.success) {
      throw new AppError(400, 'VALIDATION_FAILED', 'A valid Idempotency-Key header is required.', [
        { path: IDEMPOTENCY_KEY_HEADER, message: 'Expected 16-128 characters: letters, digits, "-" or "_"' },
      ]);
    }
    const result = await service.submitOnboarding(userIdOf(res), key.data, req.body);
    if (result.replayed) res.setHeader('Idempotent-Replayed', 'true');
    res.status(result.status).json(result.body);
  });

  r.get(ROUTES.onboarding.status, async (_req, res) => {
    res.json(await service.getStatus(userIdOf(res)));
  });

  r.get(ROUTES.onboarding.draft, async (_req, res) => {
    res.json(await service.getDraft(userIdOf(res)));
  });

  r.put(ROUTES.onboarding.draft, async (req, res) => {
    res.json(await service.saveDraft(userIdOf(res), req.body));
  });

  r.get(ROUTES.profile.me, async (_req, res) => {
    res.json(await service.getProfile(userIdOf(res)));
  });

  r.patch(ROUTES.profile.me, async (req, res) => {
    const ifMatch = req.header('if-match');
    let expectedVersion: number | undefined;
    if (ifMatch !== undefined) {
      expectedVersion = Number(ifMatch.replace(/^W\/|"/g, ''));
      if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
        throw new AppError(400, 'VALIDATION_FAILED', 'If-Match must be a profile version number.', [
          { path: 'if-match', message: 'Expected a positive integer' },
        ]);
      }
    }
    res.json(await service.updateProfile(userIdOf(res), req.body, expectedVersion));
  });

  return r;
}
