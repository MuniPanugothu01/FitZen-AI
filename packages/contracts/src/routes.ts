/** Public gateway routes (relative to the API base URL). */
export const ROUTES = {
  auth: {
    register: '/v1/auth/register',
    verifyEmail: '/v1/auth/verify-email',
    resendVerification: '/v1/auth/verify-email/resend',
    login: '/v1/auth/login',
    refresh: '/v1/auth/refresh',
    logout: '/v1/auth/logout',
    logoutAll: '/v1/auth/logout-all',
    me: '/v1/auth/me',
    sessions: '/v1/auth/sessions',
    forgotPassword: '/v1/auth/password/forgot',
    verifyResetCode: '/v1/auth/password/verify-code',
    resetPassword: '/v1/auth/password/reset',
  },
  onboarding: {
    submit: '/v1/onboarding',
    status: '/v1/onboarding/status',
    draft: '/v1/onboarding/draft',
  },
  profile: {
    me: '/v1/profile',
  },
  /** Development only; disabled (404) unless explicitly enabled outside production. */
  dev: {
    mailbox: '/v1/dev/mailbox',
  },
} as const;
