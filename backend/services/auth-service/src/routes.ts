import { Router, type Request, type Response } from 'express';
import {
  EmailOnlyRequestSchema,
  EmailSchema,
  LoginRequestSchema,
  RefreshRequestSchema,
  RegisterRequestSchema,
  ResetPasswordRequestSchema,
  ROUTES,
  VerifyEmailRequestSchema,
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

  r.post(a.register, async (req, res) => {
    const body = parseWith(RegisterRequestSchema, req.body);
    res.status(202).json(await auth.register(body));
  });

  r.post(a.resendVerification, async (req, res) => {
    const { email } = parseWith(EmailOnlyRequestSchema, req.body);
    res.status(202).json(await auth.resendVerification(email));
  });

  r.post(a.verifyEmail, async (req, res) => {
    const body = parseWith(VerifyEmailRequestSchema, req.body);
    res.json(await auth.verifyEmail(body.email, body.code, userAgent(req)));
  });

  r.post(a.login, async (req, res) => {
    const body = parseWith(LoginRequestSchema, req.body);
    res.json(await auth.login(body, userAgent(req)));
  });

  r.post(a.refresh, async (req, res) => {
    const { refreshToken } = parseWith(RefreshRequestSchema, req.body);
    res.json(await auth.refresh(refreshToken));
  });

  r.post(a.forgotPassword, async (req, res) => {
    const { email } = parseWith(EmailOnlyRequestSchema, req.body);
    res.status(202).json(await auth.forgotPassword(email));
  });

  r.post(a.verifyResetCode, async (req, res) => {
    const body = parseWith(VerifyEmailRequestSchema, req.body);
    res.json(await auth.verifyResetCode(body.email, body.code));
  });

  r.post(a.resetPassword, async (req, res) => {
    const body = parseWith(ResetPasswordRequestSchema, req.body);
    await auth.resetPassword(body.resetToken, body.password);
    res.status(204).end();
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
    const email = parseWith(EmailSchema, req.query.email);
    const messages = await models.DevMail.find({ to: email }).sort({ createdAt: -1 }).limit(5).lean();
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
