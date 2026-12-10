/**
 * Live check of the app's onboarding conversion code against a running
 * gateway (npm run smoke:frontend). Creates one throwaway user.
 */
import { AuthSessionResponseSchema, OnboardingDraftResponseSchema, ProfileResponseSchema, ROUTES } from '@fitzen/contracts';
import { INITIAL_ANSWERS } from '../../src/features/onboarding/data/onboardingStorage';
import { fromOnboardingDraft, toOnboardingDraft } from '../../src/features/onboarding/utils/onboardingDraft';
import { toOnboardingPayload } from '../../src/features/onboarding/utils/onboardingPayload';
import type { OnboardingAnswers } from '../../src/types/onboarding';
import { buildHomeView } from '../../src/features/home/utils/homeViewModel';
import { buildProfileUpdate, toEditForm } from '../../src/features/profile/utils/profileEditForm';
import { readCacheEntry, toCacheEntry } from '../../src/features/profile/data/profileCacheEntry';

const BASE = 'http://127.0.0.1:8080';
async function api(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}
const check = (label: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? ` (${extra})` : ''}`);
  if (!ok) process.exitCode = 1;
};

const email = `smoke.${Date.now()}@example.com`;
const password = 'CorrectHorse9!';

check('register', (await api('POST', ROUTES.auth.register, { displayName: 'Smoke Tester', email, password })).status === 202);
const unverified = await api('POST', ROUTES.auth.login, { email, password });
check('login before verify -> EMAIL_NOT_VERIFIED', unverified.body?.error?.code === 'EMAIL_NOT_VERIFIED', String(unverified.status));

let code: string | null = null;
for (let i = 0; i < 40 && !code; i += 1) {
  const mb = await api('GET', `${ROUTES.dev.mailbox}?email=${encodeURIComponent(email)}`);
  const text: string | undefined = mb.body?.messages?.at(-1)?.text;
  code = text ? /\b(\d{4})\b/.exec(text)?.[1] ?? null : null;
  if (!code) await new Promise((r) => setTimeout(r, 250));
}
check('dev mailbox has code', !!code);
const verified = await api('POST', ROUTES.auth.verifyEmail, { email, code });
const session = AuthSessionResponseSchema.parse(verified.body);
let token = session.tokens.accessToken;

const answers: OnboardingAnswers = {
  ...INITIAL_ANSWERS,
  displayName: session.user.displayName,
  fitnessGoal: 'lose_weight',
  gender: 'female',
  birthday: { year: 1995, month: 4, day: 17 },
  heightCm: 165.4,
  weightKg: 72.25,
  targetWeightKg: 65,
  activityLevel: 'moderate',
  experienceLevel: 'beginner',
  workoutLocation: 'home',
  workoutFrequency: '3_4_days',
  sessionDurationMin: 30,
  activities: ['yoga', 'walking'],
  diet: 'vegetarian',
  allergies: ['none'],
  healthConditions: ['none'],
  injuries: ['knee'],
  healthDataConsent: true,
  country: 'IN',
  timezone: 'Asia/Kolkata',
  language: 'en',
};

const draft = toOnboardingDraft({ ...answers, targetWeightKg: null });
check('draft built from app answers', !!draft);
check('draft saved', (await api('PUT', ROUTES.onboarding.draft, draft, token)).status === 200);
const loaded = OnboardingDraftResponseSchema.parse((await api('GET', ROUTES.onboarding.draft, undefined, token)).body);
const restored = { ...INITIAL_ANSWERS, ...fromOnboardingDraft(loaded.draft!) };
check('draft round-trips into app answers', restored.birthday?.month === 4 && restored.injuries[0] === 'knee' && restored.weightKg === 72.3);

const result = toOnboardingPayload(answers);
check('payload complete', result.ok);
if (!result.ok) throw new Error('payload incomplete');
const key = `smoke-${Date.now()}-abcdefgh`;
const first = await api('PUT', ROUTES.onboarding.submit, result.payload, token, { 'idempotency-key': key });
check('submit', first.status === 201 || first.status === 200, `${first.status} ${first.status >= 400 ? JSON.stringify(first.body) : ''}`);
const replay = await api('PUT', ROUTES.onboarding.submit, result.payload, token, { 'idempotency-key': key });
check('submit retry replays', replay.headers.get('idempotent-replayed') === 'true', String(replay.status));
check('draft closed after completion', (await api('PUT', ROUTES.onboarding.draft, draft, token)).body?.error?.code === 'CONFLICT');

// "Close and reopen": only the refresh token survives; get a new access token.
const refreshed = AuthSessionResponseSchema.parse(
  (await api('POST', ROUTES.auth.refresh, { refreshToken: session.tokens.refreshToken })).body,
);
token = refreshed.tokens.accessToken;
const status = await api('GET', ROUTES.onboarding.status, undefined, token);
check('status completed after reopen', status.body?.completed === true);
const profile = ProfileResponseSchema.parse((await api('GET', ROUTES.profile.me, undefined, token)).body);
check('profile retrieved', profile.profile.displayName === 'Smoke Tester', `${profile.targets.calories} kcal, ${profile.targets.method} v${profile.targets.methodVersion}`);
const reused = await api('POST', ROUTES.auth.refresh, { refreshToken: session.tokens.refreshToken });
check('old refresh token rejected', reused.status === 401, reused.body?.error?.code);

// Phase 2A: Home and Profile screens use this exact response and app code.
const home = buildHomeView(profile);
check(
  'home view uses server targets',
  home.calorieTarget === profile.targets.calories && home.greeting.endsWith('Smoke') && home.macros[1].goalG === profile.targets.proteinG,
  `${home.goalLine}; ${home.calorieTarget} kcal`,
);
check('targets carry input snapshot', profile.targets.inputs?.weightKg === profile.profile.weightKg);

const form = { ...toEditForm(profile.profile), weight: '70', activityLevel: 'active' as const };
const built = buildProfileUpdate(form, profile.profile);
check('edit form builds a minimal PATCH', built.ok && JSON.stringify(built.update) === '{"weightKg":70,"activityLevel":"active"}');
if (!built.ok || !built.update) throw new Error('no update');
const patched = await api('PATCH', ROUTES.profile.me, built.update, token, { 'if-match': String(profile.profile.version) });
const after = ProfileResponseSchema.parse(patched.body);
check(
  'PATCH recalculates targets and bumps version',
  after.profile.weightKg === 70 && after.profile.version === profile.profile.version + 1 && after.targets.tdeeKcal !== profile.targets.tdeeKcal,
  `${profile.targets.calories} -> ${after.targets.calories} kcal`,
);
const stale = await api('PATCH', ROUTES.profile.me, { weightKg: 69 }, token, { 'if-match': String(profile.profile.version) });
check('stale If-Match rejected through gateway', stale.status === 409, stale.body?.error?.code);
const invalid = await api('PATCH', ROUTES.profile.me, { targetWeightKg: 90 }, token);
check('server rejects goal-contradicting edit', invalid.status === 400 && invalid.body?.error?.details?.[0]?.path === 'targetWeightKg');

// A second account sees only its own data.
const emailB = `smoke.b.${Date.now()}@example.com`;
await api('POST', ROUTES.auth.register, { displayName: 'Second Person', email: emailB, password });
let codeB: string | null = null;
for (let i = 0; i < 40 && !codeB; i += 1) {
  const mb = await api('GET', `${ROUTES.dev.mailbox}?email=${encodeURIComponent(emailB)}`);
  const text: string | undefined = mb.body?.messages?.at(-1)?.text;
  codeB = text ? /\b(\d{4})\b/.exec(text)?.[1] ?? null : null;
  if (!codeB) await new Promise((r) => setTimeout(r, 250));
}
const sessionB = AuthSessionResponseSchema.parse((await api('POST', ROUTES.auth.verifyEmail, { email: emailB, code: codeB })).body);
const profileB = await api('GET', ROUTES.profile.me, undefined, sessionB.tokens.accessToken);
check('second user has no profile (no leakage)', profileB.status === 404 && profileB.body?.error?.code === 'PROFILE_NOT_FOUND');
const patchB = await api('PATCH', ROUTES.profile.me, { weightKg: 50 }, sessionB.tokens.accessToken);
check("second user cannot edit someone else's profile", patchB.status === 404);
const cachedForA = JSON.stringify(toCacheEntry(session.user.id, after));
check('device cache for user A is unreadable as user B', readCacheEntry(cachedForA, sessionB.user.id) === null && !cachedForA.includes('"knee"'));
const stillA = ProfileResponseSchema.parse((await api('GET', ROUTES.profile.me, undefined, token)).body);
check('user A data unchanged', stillA.profile.weightKg === 70);
