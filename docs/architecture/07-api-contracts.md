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
| Profile | `GET /v1/profile`, `PATCH /v1/profile` | **Implemented** (API only; no edit UI wired yet) |
| Home / targets | `GET /me/targets` | Current target version |
| Home feed | `GET /me/dashboard?date=` | Calories consumed/target, steps, workout today |
| Edit profile | `GET /me`, `PATCH /me` `{displayName, phone, username}` | Email change needs OTP |
| Settings | `GET/PATCH /me/settings` `{unitSystem, language, timezone, notifications}` | |
| Meals timeline | `GET /meals?date=` | |
| Meal log | `POST /meals`, `PATCH /meals/{id}`, `DELETE /meals/{id}` | |
| Custom meals | `GET/POST/DELETE /custom-meals` | Replaces AsyncStorage `fitzen.customMeals.v1` |
| Food search | `GET /foods?q=&limit=` | |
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
`src/features/onboarding/utils/onboardingPayload.ts` (**Implemented**); the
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
