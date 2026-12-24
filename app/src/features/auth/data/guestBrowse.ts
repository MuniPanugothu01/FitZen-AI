/** Lets Skip open Home without a signed-in session. Cleared when login is shown again. */
let allowed = false;

export function allowGuestBrowse() {
  allowed = true;
}

export function clearGuestBrowse() {
  allowed = false;
}

export function isGuestBrowse() {
  return allowed;
}
