/** Public gateway routes (relative to the API base URL). */
export const ROUTES = {
  auth: {
    register: '/v1/auth/register',
    verifyEmail: '/v1/auth/verify-email',
    resendVerification: '/v1/auth/verify-email/resend',
    login: '/v1/auth/login',
    google: '/v1/auth/google',
    refresh: '/v1/auth/refresh',
    logout: '/v1/auth/logout',
    logoutAll: '/v1/auth/logout-all',
    me: '/v1/auth/me',
    sessions: '/v1/auth/sessions',
    forgotPassword: '/v1/auth/password/forgot',
    verifyResetCode: '/v1/auth/password/verify-code',
    resetPassword: '/v1/auth/password/reset',
    requestPhoneOtp: '/v1/auth/phone/request',
    verifyPhoneOtp: '/v1/auth/phone/verify',
  },
  onboarding: {
    submit: '/v1/onboarding',
    status: '/v1/onboarding/status',
    draft: '/v1/onboarding/draft',
  },
  profile: {
    me: '/v1/profile',
    avatar: '/v1/profile/avatar',
    googleAvatar: '/v1/profile/avatar/google',
  },
  ai: {
    plan: '/v1/ai/plan',
    regeneratePlan: '/v1/ai/plan/regenerate',
    planImage: '/v1/ai/plan/images/:imageId',
    foodEstimate: '/v1/ai/food/estimate',
    foodSuggest: '/v1/ai/food/suggest',
    /** `?name=` — shared photo for a food name (JPEG/PNG), 404 when none is found. */
    foodPhoto: '/v1/ai/food/photo',
    helpChat: '/v1/ai/help/chat',
  },
  nutrition: {
    day: '/v1/nutrition/day',
    entries: '/v1/nutrition/entries',
    entry: '/v1/nutrition/entries/:entryId',
    recent: '/v1/nutrition/recent',
    history: '/v1/nutrition/history',
    favorites: '/v1/nutrition/favorites',
    favorite: '/v1/nutrition/favorites/:key',
    foodSearch: '/v1/nutrition/foods/search',
  },
  media: {
    uploadIntents: '/v1/media/upload-intents',
    confirmUpload: '/v1/media/confirm-upload',
    list: '/v1/media',
    item: '/v1/media/:mediaId',
    access: '/v1/media/:mediaId/access',
  },
  social: {
    me: '/v1/social/me',
    posts: '/v1/social/posts',
    post: '/v1/social/posts/:postId',
    postPhoto: '/v1/social/posts/:postId/photo',
    like: '/v1/social/posts/:postId/like',
    comments: '/v1/social/posts/:postId/comments',
    follow: '/v1/social/follows/:userId',
  },
  /** Development only; disabled (404) unless explicitly enabled outside production. */
  dev: {
    mailbox: '/v1/dev/mailbox',
  },
} as const;

/**
 * Service-to-service routes. Never listed in the gateway route table, so the
 * app cannot reach them; each requires a scoped service token.
 */
export const INTERNAL_ROUTES = {
  profile: {
    aiContext: '/internal/v1/users/:userId/ai-context',
  },
  media: {
    access: '/internal/v1/users/:userId/media/:mediaId/access',
    purge: '/internal/v1/users/:userId/media',
  },
} as const;
