# 07 — API Contracts

Status: auth, onboarding and profile endpoints are **Implemented** in Phase 1
(gateway + `auth-service` + `profile-service`; the exact paths are in
`packages/contracts/src/routes.ts`). Everything else is **Proposed**. Base URL
in development: `http://<dev machine>:8080`; production URL is a placeholder.
JSON over HTTPS. Schemas live in `packages/contracts` (Zod) and are shared
with the app.

## 1. Conventions

- **Auth:** `Authorization: Bearer <accessToken>` (JWT, 15 min). Refresh token
  (30 days, rotating, stored in `expo-secure-store`).
- **Versioning:** path prefix `/v1`. Breaking changes go to `/v2`; `/v1` is kept
  for at least 2 app store releases.
- **Idempotency:** `Idempotency-Key` header required on `POST` that creates
  resources (meals, scans, bookings, proposal decisions) and on `PUT /v1/onboarding`.
  Stored 24 h per user + route in the owning service's MongoDB database.
- **Pagination:** cursor based: `?limit=20&cursor=<opaque>`; response
  `{ "items": [], "nextCursor": "..." | null }`.
- **Dates:** ISO 8601 UTC for timestamps; `YYYY-MM-DD` for user-local dates.
- **Error format:**

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "targetWeightKg must be lower than weightKg for lose_weight",
    "details": [{ "path": "targetWeightKg", "rule": "goal_consistency" }],
    "requestId": "req_01H..."
  }
}
```

Codes: `VALIDATION_FAILED` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403,
`NOT_FOUND` 404, `CONFLICT` 409, `RULE_VIOLATION` 422, `RATE_LIMITED` 429,
`AI_UNAVAILABLE` 503, `INTERNAL` 500.

## 2. Endpoints mapped to frontend screens

| Screen (frontend file) | Method + path | Notes |
| --- | --- | --- |
| SignUp | `POST /v1/auth/register` `{displayName, email, password}` | **Implemented.** 202 `verification_required` for new and existing emails (no enumeration); no tokens until verified |
| OTP (verify email) | `POST /v1/auth/verify-email` `{email, code}`, `POST /v1/auth/verify-email/resend` `{email}` | **Implemented.** Returns user + tokens |
| SignIn | `POST /v1/auth/login` `{email, password}` | **Implemented.** Returns user + tokens; 403 `EMAIL_NOT_VERIFIED` (a new code is sent). App then calls `GET /v1/onboarding/status` |
| Forgot password | `POST /v1/auth/password/forgot` `{email}` | **Implemented.** Always 202; 4-digit code queued |
| OTP (reset) | `POST /v1/auth/password/verify-code` `{email, code}` | **Implemented.** Returns single-use reset token |
| New password | `POST /v1/auth/password/reset` `{resetToken, password}` | **Implemented.** Revokes all sessions |
| Token refresh | `POST /v1/auth/refresh` `{refreshToken}` | **Implemented.** Rotation + reuse detection (reuse revokes the session) |
| Log out | `POST /v1/auth/logout`, `POST /v1/auth/logout-all` | **Implemented.** Revokes current / all sessions |
| Current user | `GET /v1/auth/me`, `GET /v1/auth/sessions`, `DELETE /v1/auth/sessions/{id}` | **Implemented** |
| Onboarding (all steps) | `PUT /v1/onboarding` (body §5) + `Idempotency-Key` header | **Implemented.** Validates, stores profile and calorie targets; retries with the same key replay the result |
| Onboarding resume | `GET/PUT /v1/onboarding/draft`, `GET /v1/onboarding/status` | **Implemented.** Draft closed (409) after completion |
| Profile, Home feed, Edit profile | `GET /v1/profile`, `PATCH /v1/profile` (optional `If-Match: <version>`) | **Implemented and wired (Phase 2).** PATCH re-validates the merged profile, recalculates targets, bumps `version`; stale `If-Match` → 409 `CONFLICT`. Targets carry an `inputs` snapshot and are recalculated on read when the method version or age changed |
| Profile photo | `PUT /v1/profile/avatar` `{mimeType: image/jpeg\|image/png, data: base64}`, `GET /v1/profile/avatar?v=<n>` | **Implemented (Phase 2).** profile-service owns it. Max 256 KB decoded; bytes must match the declared type. Only this route accepts a 384 KB body, parsed after the access token is checked. Upload bumps `avatarUrl` (`?v=n`) but not the profile `version`. GET serves the caller's own photo only (`private, immutable`). **Media upgrade:** files are stored in Cloudinary as `authenticated` assets (`<root>/users/profiles/<uuid>`, server-chosen) with metadata in `media_assets`; the service fetches a pre-generated derived version through a signed URL and relays the bytes, so the contract is unchanged. Photos stored in MongoDB earlier are still served. `DELETE /v1/profile/avatar` removes the photo and returns the profile with `avatarUrl: null`; the version keeps increasing so old URLs never return a later photo |
| Profile: Feed tab counts | `GET /v1/social/me`, `PUT /v1/social/me` `{displayName}` | **Implemented.** social-service (port 4004, own database). Real `posts`, `followers`, `following` (all start at 0). The app syncs the name from the profile `displayName` |
| Profile: Feed tab posts | `GET /v1/social/posts?cursor=`, `POST /v1/social/posts` `{text?, photo?{mimeType, data}}` + `Idempotency-Key`, `DELETE /v1/social/posts/{id}`, `GET /v1/social/posts/{id}/photo` | **Implemented.** Feed = own posts + people you follow, newest first, 20 per page. Text ≤ 500 chars and/or a JPEG/PNG photo ≤ 512 KB (768 KB body allowed on this route only, parsed after auth). Retrying with the same key replays; same key with a different body → 422. Daily cap `SOCIAL_POSTS_PER_DAY` (429). Only the author can delete; deleting removes photo, likes and comments. Posts you can't see return 404 |
| Profile: likes and comments | `PUT/DELETE /v1/social/posts/{id}/like`, `GET/POST /v1/social/posts/{id}/comments` `{text}` | **Implemented.** Like is idempotent; counts are stored on the post. Comments ≤ 300 chars, last 50 shown. Post and comment text is never logged |
| Follow | `PUT/DELETE /v1/social/follows/{userId}` | **Implemented (API only).** Self-follow → 400, unknown member → 404. No people search yet, so the app has no follow button |
| Home: your plan | `GET /v1/ai/plan`, `POST /v1/ai/plan/regenerate` | **Implemented (Phase 2).** Routed to ai-orchestrator. Status and errors in doc 05 §5.3. A ready plan made by a different provider (e.g. the mock) is replaced automatically, once per day, on the next `GET`; this does not count toward the daily regenerate limit |
| Home / targets | `GET /me/targets` | Superseded by `targets` in `GET /v1/profile` |
| Home feed (consumption) | `GET /me/dashboard?date=` | Calories consumed, steps, workout today (needs meals/workout services) |
| Edit profile (account fields) | `PATCH /me` `{displayName, phone, username}` | Email change needs OTP; profile fields use `PATCH /v1/profile` |
| Settings | `GET/PATCH /me/settings` `{unitSystem, language, timezone, notifications}` | |
| Meals timeline | `GET /meals?date=` | |
| Meal log: day | `GET /v1/nutrition/day?date=YYYY-MM-DD`, `POST /v1/nutrition/entries` `{date, slot, servings, food}` + `Idempotency-Key`, `DELETE /v1/nutrition/entries/{id}` | **Implemented.** nutrition-service (port 4005, own database). `date` is the user's local day (1 year back to 2 days ahead). Totals = food × servings, computed on the server. Retry with the same key replays (200 + `Idempotent-Replayed`); same key, different body → 422. Cap `NUTRITION_ENTRIES_PER_DAY` (429). Only the owner can delete (others get 404). Home "Eaten / kcal left / macros" read this |
| Meal log: lists | `GET /v1/nutrition/recent?kind=`, `GET /v1/nutrition/history?kind=&cursor=`, `GET/PUT /v1/nutrition/favorites` `{food}`, `DELETE /v1/nutrition/favorites/{key}` | **Implemented.** Recently / Liked / History tabs, filtered by `kind` = food, meal or recipe. History pages of 30, newest first |
| Food search | `GET /v1/nutrition/foods/search?q=` | **Implemented.** Open Food Facts search, no key needed. ≤ 8 searches/min per server (OFF allows 10), cached in Upstash for 7 days. Only the query goes to OFF, never user data |
| AI: estimate a meal | `POST /v1/ai/food/estimate` `{text, slot?}` | **Implemented.** ai-orchestrator estimate agent (Groq). The text is treated as a food description, not instructions. Output is checked: calories are recomputed from macros (4/4/9), and energy over 9.2 kcal/g or macros heavier than the serving are rejected; medical claims are rejected. Cached in Upstash for 30 days by a hash of the text (the text itself is not stored). Not food → 422 |
| AI: food photo | `GET /v1/ai/food/photo?name=` | **Implemented.** A photo for a food or dish without one (AI estimates, plan meals, meal ideas). Searched once per normalized name through the image provider (only the name is sent), stored, and shared by all users; a miss is remembered for 24 h. 404 when there is no photo or no image provider. Own budget: `AI_FOOD_PHOTO_DAILY_LIMIT`, `AI_FOOD_PHOTO_USER_DAILY_LIMIT` |
| AI: meal and recipe ideas | `POST /v1/ai/food/suggest` `{slot, kind: 'meal'\|'recipe', remainingKcal?, exclude[]}` | **Implemented.** Suggestion agent: three dishes common for that meal (`meal`) or with ingredients and steps (`recipe`), never repeating `exclude` (names already shown, for "More ideas"). Diet, allergies, goal and health flags come from profile-service (`purpose=meal_suggestion`), never from the request. Budget = min(the slot's share of the daily target, remainingKcal). Off-diet foods, listed allergens, anything over 125% of the budget, or medical claims cause a rejection. One retry, then 502. Both AI routes: 20 requests per 10 min per user, plus the shared token budget |
| Custom meals | `GET/POST/DELETE /custom-meals` | Replaces AsyncStorage `fitzen.customMeals.v1` |
| Food scan | `POST /media/upload-url`, `POST /food-scans`, `GET /food-scans/{id}`, `POST /food-scans/{id}/confirm` | Async, doc 04 §4 |
| Workout plan | `GET /workouts/plan?weekStart=` | |
| Workout detail | `GET /workouts/sessions/{id}`, `POST /workouts/sessions` | |
| Adaptive plan | `GET /workouts/adaptive` | |
| Daily activity | `GET /activity?date=`, `POST /activity` | |
| Stats | `GET /stats?range=7d|30d|90d` | |
| Progress gallery | `GET/POST /progress/photos`, `DELETE /progress/photos/{id}` | |
| Weight entries | `POST /progress/weights` | May trigger target recalculation proposal |
| AI chat | `POST /ai/chat` `{conversationId?, message}` (SSE stream) | |
| AI proposals | `GET /ai/proposals?status=pending`, `POST /ai/proposals/{id}/accept`, `POST /ai/proposals/{id}/decline` | Consent step |
| Explore trainers | `GET /trainers?category=&q=&limit=&cursor=` | |
| Top rated near you | `GET /trainers/nearby?lat=&lng=&radiusKm=` | |
| Trainer profile | `GET /trainers/{id}` | |
| Coach hub | `GET /trainers/{id}/hub` | Links, socials |
| Book coach | `POST /bookings` `{trainerId, sessionType, requestedSlot}` | |
| Notifications | `GET /notifications`, `POST /notifications/{id}/read`, `DELETE /notifications/{id}` | |
| Push registration | `POST /notifications/push-tokens` | |
| Privacy | `POST /privacy/export`, `POST /privacy/delete-account`, `GET/PUT /privacy/consents` | |

## 3. Example: `GET /me/targets`

```json
{
  "version": 3,
  "calories": 1850,
  "proteinG": 120,
  "carbsG": 190,
  "fatG": 62,
  "reason": "onboarding",
  "effectiveFrom": "2026-12-10"
}
```

## 4. Example: `POST /ai/chat` stream events

```text
event: meta      data: {"conversationId":"...","agent":"nutrition_coach"}
event: token     data: {"text":"Sure, "}
event: proposal  data: {"proposalId":"...","kind":"calorie_target","proposed":{"calories":2450}}
event: done      data: {"messageId":"..."}
```

## 5. Onboarding contract and frontend/backend alignment

`PUT /v1/onboarding` body = `OnboardingPayload` (schemaVersion 1). The frontend
builds this exact object in
`app/src/features/onboarding/utils/onboardingPayload.ts` (**Implemented**); the
backend validates it with the same Zod schema (**Proposed**, Phase 3).

| # | Field | Screen (route) | Type / enum | Validation | Frontend | Backend |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | displayName | Sign up (name) | string | 1–60 chars, trimmed | Implemented (carried from sign up) | Proposed |
| 2 | fitnessGoal | `/fitness-goal` | `lose_weight` \| `gain_weight` \| `build_muscle` \| `keep_fit` | required | Implemented | Proposed |
| 3 | gender | `/gender` | `male` \| `female` \| `not_defined` | required | Implemented | Proposed |
| 4 | birthDate | `/birthday` | `YYYY-MM-DD` (app keeps `{month 0-11, day, year}` and converts) | age 13–100; 13–17 flagged `isMinor` | Implemented (age rules added) | Proposed |
| 5 | heightCm | `/height` | number | 100–250 | Implemented | Proposed |
| 6 | weightKg | `/weight` | number | 30–300 | Implemented | Proposed |
| 7 | targetWeightKg | `/target-weight` | number | 30–300; lower than weight for `lose_weight`, higher for `gain_weight`, within ±5 kg for `keep_fit`, no more than 5 kg below for `build_muscle` | Implemented (consistency check added) | Proposed |
| 8 | activityLevel | `/activity-level` | `sedentary` \| `light` \| `moderate` \| `active` \| `very_active` | required | Implemented (new) | Proposed |
| 9 | experienceLevel | `/experience-level` | `beginner` \| `intermediate` \| `advanced` | required | Implemented (new) | Proposed |
| 10 | workoutLocation | `/workout-location` | `home` \| `gym` \| `outdoor` \| `mixed` | required | Implemented (new) | Proposed |
| 11 | workoutFrequency | `/workout-frequency` | `1_2_days` \| `3_4_days` \| `5_6_days` \| `every_day` | required | Implemented | Proposed |
| 12 | sessionDurationMin | `/session-duration` | `15` \| `30` \| `45` \| `60` \| `90` | required | Implemented (new) | Proposed |
| 13 | activities | `/activities` | array of `running`, `walking`, `cycling`, `weightlifting`, `yoga`, `pilates`, `hiit`, `swimming`, `boot_camp`, `home_workouts`, `dance`, `community_workouts`, `other` | 1–13 unique | Implemented | Proposed |
| 14 | diet | `/diet` | `non_vegetarian` \| `eggetarian` \| `vegetarian` \| `vegan` \| `pescetarian` | required | Implemented (`eggetarian` added, `everything` renamed `non_vegetarian`) | Proposed |
| 15 | allergies | `/allergies` | array of `peanuts`, `tree_nuts`, `dairy`, `eggs`, `gluten`, `soy`, `fish`, `shellfish`, `sesame`, `none` | `none` is exclusive | Implemented (new) | Proposed |
| 16 | allergiesOther | `/allergies` | string \| null | ≤ 100 chars | Implemented (new) | Proposed |
| 17 | healthConditions | `/health-conditions` | array of `diabetes`, `hypertension`, `heart_condition`, `thyroid`, `pcos`, `pregnancy`, `eating_disorder_history`, `none` | `none` exclusive; requires consent | Implemented (new) | Proposed |
| 18 | injuries | `/health-conditions` | array of `knee`, `back`, `shoulder`, `ankle`, `wrist`, `hip`, `neck`, `none` | `none` exclusive; requires consent | Implemented (new) | Proposed |
| 19 | healthDataConsent | `/health-conditions` | boolean | must be true to send items other than `none` | Implemented (new) | Proposed |
| 20 | country | `/preferences` | ISO 3166-1 alpha-2 (`ZZ` = other) | required | Implemented (new) | Proposed |
| 21 | timezone | `/preferences` (auto) | IANA name, e.g. `Asia/Kolkata` | valid IANA zone | Implemented (auto-detected with `Intl`) | Proposed |
| 22 | language | `/preferences` | `en`, `hi`, `ta`, `te`, `kn`, `ml`, `mr`, `bn`, `es`, `fr`, `de`, `ar` | required | Implemented (new) | Proposed |
| 23 | unitSystem | `/preferences` | `metric` \| `imperial` | required; height/weight screen toggles stay in sync | Implemented (new) | Proposed |

Derived by the backend (never sent by the app): `ageYears`, `isMinor`, BMR, TDEE,
calorie and macro targets (doc 04 §5 rules).

Onboarding steps without stored fields: welcome carousel and the "All set"
summary screen. The journey, nutrition and workouts routes redirect to welcome
and are not part of the flow.
