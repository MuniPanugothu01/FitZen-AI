# Phase 2 Report — Dynamic Profile, Personalized Home Feed & AI Orchestrator Foundation

Date: 10 December 2026. Scope: Phase 2A (real profile data on Profile, Edit
Profile, Settings and Home) and Phase 2B (AI orchestrator foundation and
background plan generation).

## 1. Status at a glance

| Area | Implemented | Unit tested | Integration tested | Real-provider tested | Android tested |
| --- | --- | --- | --- | --- | --- |
| Profile/Home/Settings from `GET /v1/profile` | yes | yes (app logic) | yes (live gateway smoke) | n/a | **no** (needs device check) |
| Edit Profile via `PATCH /v1/profile` + `If-Match` | yes | yes | yes (live + service tests) | n/a | **no** |
| Per-user profile cache, sign-out clearing | yes | yes | yes (live smoke) | n/a | **no** |
| Targets input snapshot + stale recalculation | yes | yes | yes | n/a | n/a |
| Internal AI context API (profile-service) | yes | yes | yes (orchestrator + e2e) | n/a | n/a |
| Plan request outbox + relay | yes | yes | yes (e2e + live) | n/a | n/a |
| ai-orchestrator API + worker | yes | yes | yes (e2e + live) | n/a | n/a |
| Groq adapter | yes | yes (fake fetch, no network) | no | **no** (blocked: live calls not authorized) | n/a |
| Mock provider (demo plans) | yes | yes | yes | n/a | n/a |
| Safety rules `safety-v1` | yes | yes | yes | no | n/a |
| Budgets, rate caps, regeneration limits | yes | yes | yes | no | n/a |
| Plan shown in the original Home meal cards + Daily Routine (no extra card) | yes | yes (view model) | yes (live smoke) | n/a | **no** |
| Original Home hero, Steps/Water cards and Profile design restored (real data in place of samples) | yes | — | — | n/a | **no** |
| AI meal photos: image job, Gemini adapter, owner-only image route, gateway binary relay | yes | yes (fake fetch, mock provider) | yes (orchestrator + gateway tests) | **no** (blocked: live calls not authorized) | **no** |
| Gateway routes `/v1/ai/plan*` | yes | — | yes (e2e + live) | n/a | n/a |
| Dockerfile + compose services for orchestrator | yes | — | **no** (Docker not installed here; bundle build verified) | n/a | n/a |
| Nutrition / Workout services (plan owners) | **planned** (contracts in doc 05 §5.4) | — | — | — | — |
| Progress and AI Coach agents | **planned** (interface only) | — | — | — | — |

Scaffolded only: `PlanAgent` interface for future agents; plan ownership
contracts for nutrition-service and workout-service (documented, not built).

Blocked: live Groq evaluation. A key exists in the gitignored `backend/.env`,
but live usage was not explicitly authorized, so `AI_PROVIDER=mock` and
`AI_LIVE_CALLS_ENABLED=false` are set and no Groq request has been made.
Meal photos (ADR-014): live Gemini calls were authorized and enabled
(`AI_IMAGE_PROVIDER=gemini`). The first run reached Gemini, which returned 429
"limit: 0 … on Free Tier" for every image model, so no image was generated or
billed. Photos need billing enabled on the Google AI Studio project; until then
runs end with `imageStatus: failed` after one call and the cards keep their
default photos.

## 2. Architecture changes

- New service `backend/services/ai-orchestrator` (API on 4003, worker health on
  4013, database `fitzen_ai`, collection `plan_runs`). Gateway forwards
  `GET /v1/ai/plan` and `POST /v1/ai/plan/regenerate` to it; gateway readiness
  does not depend on it, so auth and profile keep working if AI is down.
- profile-service gains an internal route
  `GET /internal/v1/users/:userId/ai-context` guarded by a per-user, single-scope
  service token (ADR-013), and a plan request outbox written in the same update
  as onboarding submit, published to BullMQ queue `ai-plan` by a relay.
- Shared: `signServiceToken` / `requireServiceAuth`; `createQueueWorker`
  accepts a queue-wide `limiter`.
- Contracts: `packages/contracts/src/ai.ts` (agent outputs, plans, status
  response, job payload and retry policy, AI context), routes, `AI_UNAVAILABLE`.
- Decisions: ADR-008 (custom hook layer), ADR-009 (Groq first, gated),
  ADR-012 (no orchestration framework yet), ADR-013 (service tokens).
- No new profile database; no AI access to MongoDB; gateway has no business
  logic; onboarding screens unchanged.

## 3. Routes

Public (through gateway, access token required):

| Method | Path | Result |
| --- | --- | --- |
| GET | `/v1/profile` | profile + targets (Phase 2A UI) |
| PATCH | `/v1/profile` | partial update, optional `If-Match`, 409 on stale version |
| GET | `/v1/ai/plan` | plan status for the caller |
| POST | `/v1/ai/plan/regenerate` | 202 queued; 409 active; 429 daily limit; 404 before onboarding; 503 when AI disabled |

Internal only (not routed by the gateway):
`GET /internal/v1/users/:userId/ai-context?purpose=plan_generation`
(header `x-service-auth`).

## 4. Environment variables

New variables and defaults are in `backend/.env.example` and doc 13 §2a. Key
ones: `AI_CONTEXT_SECRET`, `AI_PLAN_ENQUEUE_ENABLED`, `AI_ORCHESTRATOR_URL`,
`AI_MONGO_URI`/`AI_MONGO_DB`, `AI_PROVIDER` (mock | groq | disabled),
`AI_LIVE_CALLS_ENABLED`, `GROQ_API_KEY` (backend only), `GROQ_MODEL`
(`openai/gpt-oss-20b`), budgets and limits. `npm run keys:generate` now also
generates `AI_CONTEXT_SECRET`. Nothing new is exposed through `EXPO_PUBLIC_*`.

## 5. How to run locally

```bash
cd backend
npm run dev:all          # Mongo/Redis, auth + worker, profile, ai + ai-worker, gateway
# or individually: npm run dev:ai / npm run dev:ai-worker
npm test                 # all backend suites incl. e2e
npm run typecheck
npm run smoke:frontend   # live checks against the running gateway
cd ..
npm run test:app         # app logic tests
npx tsc --noEmit
npx expo lint
```

## 6. Test evidence (10 Dec 2026, this machine)

| Suite | Result |
| --- | --- |
| backend/shared | 8 passed |
| gateway | 23 passed |
| auth-service | 45 passed |
| profile-service | 81 passed (incl. 8 new AI context / outbox tests) |
| ai-orchestrator | 41 passed (rules, Groq adapter with fake fetch, config gates, processor, API, worker) |
| e2e (gateway, real services, isolated DBs) | 10 passed (Phase 1 flow + new two-user plan flow) |
| packages/contracts | 50 passed |
| **Backend total** | **258 passed, 0 failed** |
| App logic (`npm run test:app`) | 26 passed |
| Live smoke through running gateway | 33/33 PASS (23 Phase 1/2A + 10 Phase 2B) |
| Typecheck | backend workspaces + e2e + contracts clean; app `tsc --noEmit` clean |
| Lint | changed app files clean; 13 pre-existing errors remain in untouched files |

The two-user e2e covers: register → verify (dev mailbox) → onboarding submit →
outbox relay → queue → worker → `GET /v1/ai/plan` ready for each user with their
own targets; diet/allergy/injury constraints visible in the plans; spoofed
`x-service-auth`/`x-user-id` headers ignored; internal route not reachable via
the gateway; regeneration through the gateway.

## 7. Safety and privacy notes

- Calorie, macro, meal budget and session numbers come from code only.
- Minors and pregnancy: no plan, fixed message, no provider call.
  Eating-disorder history: no meal plan. Cardiometabolic flags: capped sessions,
  moderate intensity, doctor notice.
- Every model output is schema-validated and checked by deterministic rules;
  violations are rejected and logged by rule name only (no plan text).
- Job payloads carry ids only. Logs contain no tokens, keys, health data or plan
  text. The Groq adapter never logs the key or provider error bodies (tested).
- Plans are stored as proposals with `rulesVersion`, provider and model.
- Mock plans are labelled "Demo" in the app and in plan notices.

## 8. Known limitations

- Android UI not verified on a device by me; please check Home, Profile,
  Edit Profile and the plan card on the dev build.
- No real-provider run: prompt quality and pass rates under Groq are unknown.
- Safety rules are keyword based: broad on purpose, so some safe meals or
  exercises may be rejected; they cannot catch every unsafe phrasing.
- Dead letters live in BullMQ's failed set (7 days) plus `failed` runs; there
  is no replay UI or alerting yet.
- Plans are not editable or acceptable yet; acceptance needs the nutrition and
  workout services.
- Docker images and compose services were not built here (Docker is not
  installed); the esbuild bundle builds and the compose file parses.
- MongoDB Atlas is **not** connected: the Atlas URI provided still contains
  `<db_password>`, and all services use local MongoDB at 127.0.0.1:27017.

## 9. Next milestone

Phase 3: nutrition-service and workout-service as plan owners (accept/reject
flow per ADR-007, meal log and workout session APIs), then an authorized,
budget-capped live Groq evaluation run to record real pass rates.
