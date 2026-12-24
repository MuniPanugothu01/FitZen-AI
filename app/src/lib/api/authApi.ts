import {
  AuthSessionResponseSchema,
  MeResponseSchema,
  OTP_LENGTH,
  ROUTES,
  type AuthSessionResponse,
} from '@fitzen/contracts';
import { apiRequest } from './client';

const A = ROUTES.auth;

export const authApi = {
  loginWithGoogle: async (idToken: string): Promise<AuthSessionResponse> =>
    AuthSessionResponseSchema.parse(await apiRequest(A.google, { method: 'POST', body: { idToken } })),

  logout: () => apiRequest<void>(A.logout, { method: 'POST', auth: true }),

  me: async () => MeResponseSchema.parse(await apiRequest(A.me, { auth: true })),

  requestPhoneOtp: (phone: string) =>
    apiRequest<{ status: 'accepted' }>(A.requestPhoneOtp, { method: 'POST', body: { phone } }),

  verifyPhoneOtp: async (phone: string, code: string): Promise<AuthSessionResponse> =>
    AuthSessionResponseSchema.parse(await apiRequest(A.verifyPhoneOtp, { method: 'POST', body: { phone, code } })),

  /** Development mailbox only. The gateway hides this route outside local dev. */
  devPhoneCode: async (phone: string): Promise<string | null> => {
    const body = await apiRequest<{ messages?: { text?: string; kind?: string }[] }>(
      `${ROUTES.dev.mailbox}?phone=${encodeURIComponent(phone)}`,
    );
    const text = body.messages?.find((m) => m.kind === 'phone_verification_code')?.text ?? '';
    return new RegExp(`\\b(\\d{${OTP_LENGTH}})\\b`).exec(text)?.[1] ?? null;
  },
};
