import { router, type Href } from 'expo-router';

let navLocked = false;
const LOCK_MS = 800;

/** Runs an action once; ignores rapid repeat taps while locked. */
export function withNavLock(action: () => void) {
  if (navLocked) return;
  navLocked = true;
  try {
    action();
  } finally {
    setTimeout(() => {
      navLocked = false;
    }, LOCK_MS);
  }
}

/** Prevents double-tap from opening the same screen multiple times. */
export function safePush(href: Href) {
  withNavLock(() => {
    router.push(href);
  });
}

/** Debounced navigate for tab/stack jumps. */
export function safeNavigate(href: Href) {
  withNavLock(() => {
    router.navigate(href);
  });
}
