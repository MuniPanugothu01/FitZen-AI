import { Router, type Response } from 'express';
import { IDEMPOTENCY_KEY_HEADER, IdempotencyKeySchema, POST_BODY_LIMIT, ROUTES } from '@fitzen/contracts';
import { AppError, getContext, jsonBody, requireUser } from '@fitzen/backend-shared';
import type { SocialService } from './socialService';

const userIdOf = (res: Response) => getContext(res).userId as string;
const param = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export function socialRoutes(service: SocialService): Router {
  const r = Router();
  r.use(requireUser);
  const s = ROUTES.social;

  r.get(s.me, async (_req, res) => {
    res.json(await service.summary(userIdOf(res)));
  });

  r.put(s.me, async (req, res) => {
    res.json(await service.setMe(userIdOf(res), req.body));
  });

  r.get(s.posts, async (req, res) => {
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    res.setHeader('Cache-Control', 'no-store');
    res.json(await service.listPosts(userIdOf(res), cursor));
  });

  r.post(s.posts, jsonBody(POST_BODY_LIMIT), async (req, res) => {
    const key = IdempotencyKeySchema.safeParse(req.header(IDEMPOTENCY_KEY_HEADER));
    if (!key.success) {
      throw new AppError(400, 'VALIDATION_FAILED', 'A valid Idempotency-Key header is required.', [
        { path: IDEMPOTENCY_KEY_HEADER, message: 'Expected 16-128 characters: letters, digits, "-" or "_"' },
      ]);
    }
    const result = await service.createPost(userIdOf(res), key.data, req.body);
    if (result.status === 200) res.setHeader('Idempotent-Replayed', 'true');
    res.status(result.status).json(result.post);
  });

  r.delete(s.post, async (req, res) => {
    await service.deletePost(userIdOf(res), param(req.params.postId));
    res.status(204).end();
  });

  r.get(s.postPhoto, async (req, res) => {
    const photo = await service.getPhoto(userIdOf(res), param(req.params.postId));
    // A post's photo never changes; access is re-checked on every fetch.
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    res.type(photo.mimeType).send(photo.data);
  });

  r.put(s.like, async (req, res) => {
    res.json(await service.setLike(userIdOf(res), param(req.params.postId), true));
  });

  r.delete(s.like, async (req, res) => {
    res.json(await service.setLike(userIdOf(res), param(req.params.postId), false));
  });

  r.get(s.comments, async (req, res) => {
    res.json(await service.listComments(userIdOf(res), param(req.params.postId)));
  });

  r.post(s.comments, async (req, res) => {
    res.status(201).json(await service.addComment(userIdOf(res), param(req.params.postId), req.body));
  });

  r.put(s.follow, async (req, res) => {
    res.json(await service.setFollow(userIdOf(res), param(req.params.userId), true));
  });

  r.delete(s.follow, async (req, res) => {
    res.json(await service.setFollow(userIdOf(res), param(req.params.userId), false));
  });

  return r;
}
