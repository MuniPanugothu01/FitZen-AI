import {
  AuthSessionResponseSchema,
  MeResponseSchema,
  ROUTES,
  VerifyResetCodeResponseSchema,
  type AuthSessionResponse,
} from '@fitzen/contracts';
import { apiRequest } from './client';

const A = ROUTES.auth;

export const authApi = {
  register: (input: { displayName: string; email: string; password: string }) =>
    apiRequest<{ status: 'verification_required' }>(A.register, { method: 'POST', body: input }),

  verifyEmail: async (email: string, code: string): Promise<AuthSessionResponse> =>
    AuthSessionResponseSchema.parse(await apiRequest(A.verifyEmail, { method: 'POST', body: { email, code } })),

  resendVerification: (email: string) =>
    apiRequest<{ status: 'accepted' }>(A.resendVerification, { method: 'POST', body: { email } }),

  login: async (email: string, password: string): Promise<AuthSessionResponse> =>
    AuthSessionResponseSchema.parse(await apiRequest(A.login, { method: 'POST', body: { email, password } })),

  logout: () => apiRequest<void>(A.logout, { method: 'POST', auth: true }),

  me: async () => MeResponseSchema.parse(await apiRequest(A.me, { auth: true })),

  forgotPassword: (email: string) =>
    apiRequest<{ status: 'accepted' }>(A.forgotPassword, { method: 'POST', body: { email } }),

  verifyResetCode: async (email: string, code: string) =>
    VerifyResetCodeResponseSchema.parse(await apiRequest(A.verifyResetCode, { method: 'POST', body: { email, code } })),

  resetPassword: (resetToken: string, password: string) =>
    apiRequest<void>(A.resetPassword, { method: 'POST', body: { resetToken, password } }),
};
