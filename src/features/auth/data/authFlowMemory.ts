import type { Href } from 'expo-router';

/**
 * Short-lived values passed between auth screens in memory only, so they
 * never land in route params or storage.
 */
let passwordResetToken: string | null = null;
let returnAfterAuth: Href | null = null;

export const authFlowMemory = {
  setResetToken(token: string) {
    passwordResetToken = token;
  },
  getResetToken() {
    return passwordResetToken;
  },
  clearResetToken() {
    passwordResetToken = null;
  },
  /** Screen to resume once sign-in / verification succeeds (e.g. All Set). */
  setReturnAfterAuth(href: Href) {
    returnAfterAuth = href;
  },
  takeReturnAfterAuth() {
    const href = returnAfterAuth;
    returnAfterAuth = null;
    return href;
  },
};
