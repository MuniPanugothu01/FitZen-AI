import { Router, type Request, type Response } from 'express';
import {
  EmailSchema,
  GoogleLoginRequestSchema,
  RefreshRequestSchema,
  PhoneOnlyRequestSchema,
  PhoneSchema,
  ROUTES,
  VerifyPhoneRequestSchema,
} from '@fitzen/contracts';
import { getContext, parseWith, requireUser } from '@fitzen/backend-shared';
import type { AuthService } from './authService';
import type { AuthModels } from './models';

const userAgent = (req: Request) => req.header('user-agent') ?? null;
const ctxUser = (res: Response) => {
  const ctx = getContext(res);
  return { userId: ctx.userId as string, sessionId: ctx.sessionId };
};

export function authRoutes(auth: AuthService): Router {
  const r = Router();
  const a = ROUTES.auth;

  r.post(a.google, async (req, res) => {
    const body = parseWith(GoogleLoginRequestSchema, req.body);
    res.json(await auth.loginWithGoogle(body.idToken, userAgent(req)));
  });

  r.post(a.refresh, async (req, res) => {
    const { refreshToken } = parseWith(RefreshRequestSchema, req.body);
    res.json(await auth.refresh(refreshToken));
  });

  r.post(a.requestPhoneOtp, async (req, res) => {
    const body = parseWith(PhoneOnlyRequestSchema, req.body);
    res.status(202).json(await auth.requestPhoneOtp(body));
  });

  r.post(a.verifyPhoneOtp, async (req, res) => {
    const body = parseWith(VerifyPhoneRequestSchema, req.body);
    res.json(await auth.verifyPhoneOtp(body.phone, body.code, userAgent(req)));
  });

  r.post(a.logout, requireUser, async (_req, res) => {
    const { userId, sessionId } = ctxUser(res);
    await auth.logout(userId, sessionId);
    res.status(204).end();
  });

  r.post(a.logoutAll, requireUser, async (_req, res) => {
    await auth.logoutAll(ctxUser(res).userId);
    res.status(204).end();
  });

  r.get(a.me, requireUser, async (_req, res) => {
    const { userId, sessionId } = ctxUser(res);
    res.json(await auth.me(userId, sessionId));
  });

  r.get(a.sessions, requireUser, async (_req, res) => {
    const { userId, sessionId } = ctxUser(res);
    res.json(await auth.listSessions(userId, sessionId));
  });

  r.delete(`${a.sessions}/:sessionId`, requireUser, async (req, res) => {
    await auth.revokeSession(ctxUser(res).userId, String(req.params.sessionId));
    res.status(204).end();
  });

  return r;
}

/**
 * Development-only: read the last messages written by the dev-mailbox email
 * adapter. Mounted only when ENABLE_DEV_MAILBOX=true, which config rejects in
 * production. The response states that nothing was delivered.
 */
export function devMailboxRoutes(models: AuthModels): Router {
  const r = Router();
  r.get(ROUTES.dev.mailbox, async (req, res) => {
    const to =
      typeof req.query.phone === 'string'
        ? parseWith(PhoneSchema, req.query.phone)
        : parseWith(EmailSchema, req.query.email);
    const messages = await models.DevMail.find({ to }).sort({ createdAt: -1 }).limit(5).lean();
    res.json({
      delivered: false,
      notice: 'Development mailbox. These messages were NOT sent to a real inbox.',
      messages: messages.map((m) => ({
        subject: m.subject,
        text: m.text,
        kind: m.kind,
        createdAt: (m as unknown as { createdAt: Date }).createdAt.toISOString(),
      })),
    });
  });
  return r;
}
