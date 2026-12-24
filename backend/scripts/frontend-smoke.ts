/**
 * Live check of the app's onboarding conversion code against a running
 * gateway (npm run smoke:frontend). Creates one throwaway user.
 */
import {
  AuthSessionResponseSchema,
  DayLogResponseSchema,
  FoodEstimateResponseSchema,
  FoodSuggestResponseSchema,
  OnboardingDraftResponseSchema,
  entryPath,
  PlanStatusResponseSchema,
  PostListResponseSchema,
  PostSchema,
  ProfileResponseSchema,
  ROUTES,
  postCommentsPath,
  postLikePath,
  postPath,
  type PlanStatusResponse,
} from '@fitzen/contracts';
import { mealSlotView, routineItems } from '../../app/src/features/home/utils/planViewModel';
import { localDateKey, slotEntries } from '../../app/src/features/meal-log/utils/mealLogViewModel';
import { INITIAL_ANSWERS } from '../../app/src/features/onboarding/data/onboardingStorage';
import { fromOnboardingDraft, toOnboardingDraft } from '../../app/src/features/onboarding/utils/onboardingDraft';
import { toOnboardingPayload } from '../../app/src/features/onboarding/utils/onboardingPayload';
import type { OnboardingAnswers } from '../../app/src/types/onboarding';
import { buildHomeView } from '../../app/src/features/home/utils/homeViewModel';
import { buildProfileUpdate, toEditForm } from '../../app/src/features/profile/utils/profileEditForm';
import { readCacheEntry, toCacheEntry } from '../../app/src/features/profile/data/profileCacheEntry';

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

const phone = `+9193${String(Date.now()).slice(-8)}`;

check('request phone code', (await api('POST', ROUTES.auth.requestPhoneOtp, { phone })).status === 202);

let code: string | null = null;
for (let i = 0; i < 40 && !code; i += 1) {
  const mb = await api('GET', `${ROUTES.dev.mailbox}?phone=${encodeURIComponent(phone)}`);
  const text: string | undefined = mb.body?.messages?.find((message: { kind?: string }) => message.kind === 'phone_verification_code')?.text;
  code = text ? /\b(\d{6})\b/.exec(text)?.[1] ?? null : null;
  if (!code) await new Promise((r) => setTimeout(r, 250));
}
check('dev mailbox has code', !!code);
const verified = await api('POST', ROUTES.auth.verifyPhoneOtp, { phone, code });
const session = AuthSessionResponseSchema.parse(verified.body);
let token = session.tokens.accessToken;

const answers: OnboardingAnswers = {
  ...INITIAL_ANSWERS,
  displayName: 'Smoke Tester',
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

// Reuse detection revoked that session family; sign in again.
await api('POST', ROUTES.auth.requestPhoneOtp, { phone });
let reloginCode: string | null = null;
for (let i = 0; i < 40 && !reloginCode; i += 1) {
  const mb = await api('GET', `${ROUTES.dev.mailbox}?phone=${encodeURIComponent(phone)}`);
  const text: string | undefined = mb.body?.messages?.find((message: { kind?: string }) => message.kind === 'phone_verification_code')?.text;
  reloginCode = text ? /\b(\d{6})\b/.exec(text)?.[1] ?? null : null;
  if (!reloginCode) await new Promise((r) => setTimeout(r, 250));
}
const relogin = AuthSessionResponseSchema.parse((await api('POST', ROUTES.auth.verifyPhoneOtp, { phone, code: reloginCode })).body);
token = relogin.tokens.accessToken;

// Phase 2A: Home and Profile screens use this exact response and app code.
const home = buildHomeView(profile);
check(
  'home view uses server targets',
  home.calorieTarget === profile.targets.calories && home.macros[1].goalG === profile.targets.proteinG,
  `${home.calorieTarget} kcal`,
);
check('targets carry input snapshot', profile.targets.inputs?.weightKg === profile.profile.weightKg);

const form = { ...toEditForm(profile.profile), weight: '70', activityLevel: 'active' as const };
const built = buildProfileUpdate(form, profile.profile);
check('edit form builds a minimal PATCH', built.ok && JSON.stringify(built.update) === '{"weightKg":70,"activityLevel":"active"}');
if (!built.ok || !built.update) throw new Error('no update');
const patched = await api('PATCH', ROUTES.profile.me, built.update, token, { 'if-match': String(profile.profile.version) });
if (patched.status !== 200) throw new Error(`PATCH failed: ${patched.status} ${JSON.stringify(patched.body)}`);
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
const phoneB = `+9192${String(Date.now()).slice(-8)}`;
await api('POST', ROUTES.auth.requestPhoneOtp, { phone: phoneB });
let codeB: string | null = null;
for (let i = 0; i < 40 && !codeB; i += 1) {
  const mb = await api('GET', `${ROUTES.dev.mailbox}?phone=${encodeURIComponent(phoneB)}`);
  const text: string | undefined = mb.body?.messages?.find((message: { kind?: string }) => message.kind === 'phone_verification_code')?.text;
  codeB = text ? /\b(\d{6})\b/.exec(text)?.[1] ?? null : null;
  if (!codeB) await new Promise((r) => setTimeout(r, 250));
}
const sessionB = AuthSessionResponseSchema.parse((await api('POST', ROUTES.auth.verifyPhoneOtp, { phone: phoneB, code: codeB })).body);
const profileB = await api('GET', ROUTES.profile.me, undefined, sessionB.tokens.accessToken);
check('second user has no profile (no leakage)', profileB.status === 404 && profileB.body?.error?.code === 'PROFILE_NOT_FOUND');
const patchB = await api('PATCH', ROUTES.profile.me, { weightKg: 50 }, sessionB.tokens.accessToken);
check("second user cannot edit someone else's profile", patchB.status === 404);
const cachedForA = JSON.stringify(toCacheEntry(session.user.id, after));
check('device cache for user A is unreadable as user B', readCacheEntry(cachedForA, sessionB.user.id) === null && !cachedForA.includes('"knee"'));
const stillA = ProfileResponseSchema.parse((await api('GET', ROUTES.profile.me, undefined, token)).body);
check('user A data unchanged', stillA.profile.weightKg === 70);

// Profile photo: upload through the gateway, served back only to its owner.
const photoBytes = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60_000, 7), Buffer.from([0xff, 0xd9])]);
const uploaded = await api('PUT', ROUTES.profile.avatar, { mimeType: 'image/jpeg', data: photoBytes.toString('base64') }, token);
const withPhoto = uploaded.status === 200 ? ProfileResponseSchema.parse(uploaded.body) : null;
check('photo upload through gateway', withPhoto?.profile.avatarUrl === '/v1/profile/avatar?v=1', `${uploaded.status}`);
const photoRes = await fetch(BASE + (withPhoto?.profile.avatarUrl ?? ROUTES.profile.avatar), { headers: { authorization: `Bearer ${token}` } });
const served = Buffer.from(await photoRes.arrayBuffer());
check('photo served byte-for-byte', photoRes.headers.get('content-type') === 'image/jpeg' && served.equals(photoBytes), `${served.length} bytes`);
const photoB = await fetch(BASE + ROUTES.profile.avatar, { headers: { authorization: `Bearer ${sessionB.tokens.accessToken}` } });
check("second user cannot read user A's photo", photoB.status === 404);
const fakePhoto = await api('PUT', ROUTES.profile.avatar, { mimeType: 'image/jpeg', data: Buffer.from('<svg/>').toString('base64') }, token);
check('non-image upload rejected', fakePhoto.status === 400);

// Profile feed: real posts, likes, comments and follower counts via the social service.
const tokenB = sessionB.tokens.accessToken;
const me = await api('PUT', ROUTES.social.me, { displayName: 'Smoke Tester' }, token);
check('feed summary starts at zero', me.status === 200 && me.body?.followers === 0 && me.body?.posts === 0, `${me.status}`);
const postKey = `smoke-post-${Date.now()}`;
const postBody = { text: 'Leg day done', photo: { mimeType: 'image/jpeg', data: photoBytes.toString('base64') } };
const created = await api('POST', ROUTES.social.posts, postBody, token, { 'idempotency-key': postKey });
const post = PostSchema.safeParse(created.body).data;
check('post with photo created', created.status === 201 && post?.text === 'Leg day done' && !!post.photoUrl, `${created.status}`);
const postReplay = await api('POST', ROUTES.social.posts, postBody, token, { 'idempotency-key': postKey });
check('post retry does not duplicate', postReplay.body?.id === post?.id && postReplay.headers.get('idempotent-replayed') === 'true');
if (!post) throw new Error('post not created');
const postPhoto = await fetch(BASE + post.photoUrl!, { headers: { authorization: `Bearer ${token}` } });
check('post photo served', postPhoto.status === 200 && Buffer.from(await postPhoto.arrayBuffer()).equals(photoBytes));
check('non-follower cannot see the post', (await api('GET', postCommentsPath(post.id), undefined, tokenB)).status === 404);
await api('PUT', ROUTES.social.me, { displayName: 'Second Person' }, tokenB);
check('follow', (await api('PUT', ROUTES.social.follow.replace(':userId', session.user.id), undefined, tokenB)).status === 200);
const liked = await api('PUT', postLikePath(post.id), undefined, tokenB);
check('follower likes the post', liked.body?.likeCount === 1 && liked.body?.likedByMe === true, `${liked.status}`);
const commented = await api('POST', postCommentsPath(post.id), { text: 'Nice work!' }, tokenB);
check('follower comments', commented.status === 201, `${commented.status}`);
const feedA = PostListResponseSchema.parse((await api('GET', ROUTES.social.posts, undefined, token)).body);
const counts = await api('GET', ROUTES.social.me, undefined, token);
check(
  'author sees real counts',
  feedA.posts[0]?.likeCount === 1 && feedA.posts[0]?.commentCount === 1 && counts.body?.followers === 1 && counts.body?.posts === 1,
  `${counts.body?.followers} followers`,
);
check("follower can't delete the post", (await api('DELETE', postPath(post.id), undefined, tokenB)).status === 404);
check('author deletes the post', (await api('DELETE', postPath(post.id), undefined, token)).status === 204);

// Phase 2B: the onboarding plan arrives in the background via the orchestrator.
async function waitForPlan(accessToken: string, accept: (plan: PlanStatusResponse) => boolean) {
  for (let i = 0; i < 120; i += 1) {
    const res = await api('GET', ROUTES.ai.plan, undefined, accessToken);
    if (res.status === 200) {
      const plan = PlanStatusResponseSchema.parse(res.body);
      if (accept(plan)) return plan;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}
const planA = await waitForPlan(token, (p) => p.status === 'ready' || p.status === 'failed' || p.status === 'not_eligible');
check('onboarding plan ready through gateway', planA?.status === 'ready', `${planA?.status} via ${planA?.provider}`);
if (planA?.plan) {
  const budgets = planA.plan.nutrition?.mealBudgets.reduce((s, b) => s + b.kcal, 0);
  check('meal budgets come from server targets', budgets === planA.plan.nutrition?.dailyCalories);
  const breakfast = mealSlotView('breakfast', planA, stillA.targets.calories);
  const plannedBreakfast = planA.plan.nutrition?.meals.find((m) => m.slot === 'breakfast')?.title ?? '';
  check('home meal cards show the planned meals', breakfast.subtitle.startsWith(plannedBreakfast) && plannedBreakfast.length > 0, breakfast.subtitle);
  check('daily routine shows planned sessions', (routineItems(planA)?.length ?? 0) >= 2);
  check(
    'meal photo status reported (disabled unless AI_IMAGE_PROVIDER is set)',
    planA.plan.imageStatus === 'disabled' ? planA.plan.mealImages.length === 0 : planA.plan.imageStatus !== undefined,
    planA.plan.imageStatus,
  );
  check('plan text respects knee injury', !/lunge|jump|pistol/i.test(JSON.stringify(planA.plan.workout)));
}
const regen = await api('POST', ROUTES.ai.regeneratePlan, undefined, token);
check('regenerate accepted', regen.status === 202, String(regen.status));
const regenerated = await waitForPlan(token, (p) => p.status === 'ready' && p.profileVersion === stillA.profile.version);
check('regenerated plan uses latest profile version', regenerated?.profileVersion === stillA.profile.version, `v${regenerated?.profileVersion}`);
const planB = await api('GET', ROUTES.ai.plan, undefined, sessionB.tokens.accessToken);
check("second user sees no plan of user A's", planB.status === 200 && planB.body.status === 'none' && planB.body.plan === null);
const regenB = await api('POST', ROUTES.ai.regeneratePlan, undefined, sessionB.tokens.accessToken);
check('plan request before onboarding -> PROFILE_NOT_FOUND', regenB.status === 404 && regenB.body?.error?.code === 'PROFILE_NOT_FOUND');
const spoofed = await api('GET', ROUTES.ai.plan, undefined, sessionB.tokens.accessToken, { 'x-service-auth': 'forged', 'x-user-id': session.user.id });
check('spoofed identity headers are ignored', spoofed.body?.status === 'none');
const internalRoute = await api('GET', `/internal/v1/users/${session.user.id}/ai-context?purpose=plan_generation`, undefined, token);
check('internal AI context route not exposed by gateway', internalRoute.status === 404);

// Meal logging: nutrition-service and the AI food agents through the gateway.
const today = localDateKey(new Date());
const estimate = await api('POST', ROUTES.ai.foodEstimate, { text: '2 idli with sambar', slot: 'breakfast' }, token);
const estimated = FoodEstimateResponseSchema.safeParse(estimate.body);
check(
  'AI estimate agent splits a typed meal into foods',
  estimate.status === 200 && estimated.success && estimated.data.items.every((f) => Math.abs(f.kcal - (f.carbsG * 4 + f.proteinG * 4 + f.fatG * 9)) <= 2),
  estimated.success ? estimated.data.items.map((f) => `${f.name} ${f.kcal} kcal`).join(', ') : String(estimate.status),
);
const started = Date.now();
const cachedEstimate = await api('POST', ROUTES.ai.foodEstimate, { text: '2 IDLI with sambar' }, token);
check('repeat estimate served from cache', cachedEstimate.status === 200 && JSON.stringify(cachedEstimate.body.items) === JSON.stringify(estimate.body?.items), `${Date.now() - started} ms`);
const suggest = await api('POST', ROUTES.ai.foodSuggest, { slot: 'lunch', remainingKcal: 500 }, token);
const suggested = FoodSuggestResponseSchema.safeParse(suggest.body);
check(
  'AI recipe agent respects the vegetarian profile and budget',
  suggest.status === 200 && suggested.success &&
    !/chicken|beef|pork|mutton|fish|salmon|tuna|shrimp|prawn/i.test(JSON.stringify(suggested.data.recipes)) &&
    suggested.data.recipes.every((r) => r.kcal <= 625 && r.steps.length >= 2),
  suggested.success ? suggested.data.recipes.map((r) => `${r.name} ${r.kcal} kcal`).join(', ') : `${suggest.status} ${JSON.stringify(suggest.body?.error)}`,
);
const lunchRes = await api('POST', ROUTES.ai.foodSuggest, { slot: 'lunch', kind: 'meal' }, token);
const lunchIdeas = FoodSuggestResponseSchema.safeParse(lunchRes.body);
const shown = lunchIdeas.success ? lunchIdeas.data.recipes.map((r) => r.name) : [];
const moreRes = await api('POST', ROUTES.ai.foodSuggest, { slot: 'lunch', kind: 'meal', exclude: shown }, token);
const moreIdeas = FoodSuggestResponseSchema.safeParse(moreRes.body);
const moreNames = moreIdeas.success ? moreIdeas.data.recipes.map((r) => r.name) : [];
check(
  '"More lunch ideas" returns new meals',
  shown.length > 0 && moreNames.length > 0 && moreNames.every((n) => !shown.includes(n)),
  shown.length && moreNames.length
    ? `${shown.join(', ')} → ${moreNames.join(', ')}`
    : `${lunchRes.status} ${moreRes.status} ${JSON.stringify(lunchRes.body?.error ?? moreRes.body?.error)}`,
);
const dishPhoto = await fetch(`${BASE}${ROUTES.ai.foodPhoto}?name=${encodeURIComponent(shown[0] ?? 'masala dosa')}`, { headers: { authorization: `Bearer ${token}` } });
check(
  'dish photo served (404 when no image provider is set)',
  (dishPhoto.status === 200 && /^image\//.test(dishPhoto.headers.get('content-type') ?? '')) || dishPhoto.status === 404,
  `${dishPhoto.status} ${dishPhoto.headers.get('content-type') ?? ''}`,
);
const search = await api('GET', `${ROUTES.nutrition.foodSearch}?q=greek%20yogurt`, undefined, token);
check('food search returns Open Food Facts items', search.status === 200 && Array.isArray(search.body.foods), `${search.status} · ${search.body?.foods?.length ?? 0} foods`);

const food = estimated.success ? estimated.data.items[0]! : null;
if (food) {
  const key = `smoke-${Date.now()}-entry-key`;
  const logged = await api('POST', ROUTES.nutrition.entries, { date: today, slot: 'breakfast', servings: 1.5, food }, token, { 'idempotency-key': key });
  check('food logged after server confirms', logged.status === 201 && logged.body.totals.kcal === Math.round(food.kcal * 1.5), String(logged.status));
  const replay = await api('POST', ROUTES.nutrition.entries, { date: today, slot: 'breakfast', servings: 1.5, food }, token, { 'idempotency-key': key });
  check('retrying the same log is idempotent', replay.status === 200 && replay.body.id === logged.body.id);
  const day = DayLogResponseSchema.parse((await api('GET', `${ROUTES.nutrition.day}?date=${today}`, undefined, token)).body);
  const breakfastKcal = slotEntries(day, 'breakfast').kcal;
  check('day totals reflect the log', day.entries.length === 1 && day.totals.kcal === breakfastKcal && breakfastKcal > 0, `${day.totals.kcal} kcal`);
  const liked = await api('PUT', ROUTES.nutrition.favorites, { food }, token);
  const favs = await api('GET', `${ROUTES.nutrition.favorites}?kind=${food.kind}`, undefined, token);
  check('liked food appears in Liked', liked.status === 200 && favs.body.foods.some((f: { key: string }) => f.key === liked.body.key));
  const recent = await api('GET', `${ROUTES.nutrition.recent}?kind=${food.kind}`, undefined, token);
  check('logged food appears in Recently', recent.body.foods.length === 1);
  const otherDay = await api('GET', `${ROUTES.nutrition.day}?date=${today}`, undefined, sessionB.tokens.accessToken);
  check("second user cannot see user A's log", otherDay.status === 200 && otherDay.body.entries.length === 0);
  check("second user cannot delete user A's entry", (await api('DELETE', entryPath(logged.body.id), undefined, sessionB.tokens.accessToken)).status === 404);
  check('entry removed', (await api('DELETE', entryPath(logged.body.id), undefined, token)).status === 204);
}
