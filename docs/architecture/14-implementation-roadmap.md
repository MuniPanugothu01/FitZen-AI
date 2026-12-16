# 14 — Implementation Roadmap

Each phase ends with a review. No phase starts before the previous one is approved.

```mermaid
flowchart LR
  p0[Phase0Architecture] --> p1[Phase1Foundation]
  p1 --> p2[Phase2AuthUsers]
  p2 --> p3[Phase3OnboardingTargets]
  p3 --> p4[Phase4MealsFoods]
  p4 --> p5[Phase5WorkoutsProgress]
  p5 --> p6[Phase6AiCoach]
  p6 --> p7[Phase7FoodVision]
  p7 --> p8[Phase8MarketplaceNotifications]
  p8 --> p9[Phase9HardeningLaunch]
```

| Phase | Deliverables | Exit criteria | Depends on |
| --- | --- | --- | --- |
| **0 Architecture** (this phase) | 15 docs in `docs/architecture/`; frontend onboarding aligned with the contract (new screens, fields, validation, saved on device, `toOnboardingPayload`) | Docs reviewed and approved; `tsc` and `expo lint` clean | — |
| **1 Foundation** | `backend/` (Express, TS, config, logger, error handler, health checks), `packages/contracts` with the onboarding schema, `docker compose` for Mongo/Redis/MinIO, CI pipeline, app `app/src/lib/api` client | API boots locally; contract tests pass in CI | 0 |
| **2 Auth and users** | Register, login, refresh rotation, OTP reset, logout, `/me`, edit profile save, settings; `expo-secure-store` (dev-client rebuild) | Auth e2e tests pass; tokens never in AsyncStorage | 1 |
| **3 Onboarding and targets** | `PUT/GET /onboarding`, calorie engine, `nutrition_targets` versions, outbox + worker skeleton; home shows real target | All doc 07 §5 rows validated server-side; engine unit tests pass | 2 |
| **4 Meals and foods** | Foods catalogue import, meal logs, custom meals migration from AsyncStorage, daily totals | Meals screens use API; offline read cache | 3 |
| **5 Workouts and progress** | Plan generator (rules based on experience/location/frequency/duration/injuries), sessions, weights, photos, stats | Workout/Stats screens use API | 3 |
| **6 AI coach** | Router, 3 agents, tool gateway, proposals, MockLlmProvider, eval suite; real provider only after cost approval | Eval pass bars (doc 12 §3) met with recorded runs | 4, 5 |
| **7 Food vision** | Upload URLs, scan workflow, confirmation screen wired to API | Scan p95 < 15 s on staging; no unconfirmed logging | 4, 6 |
| **8 Marketplace and notifications** | Trainers API, nearby search, bookings, notifications API, push tokens, reminders | Coach and notification screens use API | 2 |
| **9 Hardening and launch** | Load tests, security scan, privacy export/delete, dashboards, alerts, staging soak, store submission | SLOs met in load tests; ASVS checklist done; launch approval | 1–8 |

## Status (December 2026)

Delivered so far (details in `docs/reports/`):

- **Phase 1 (as executed):** gateway, auth-service + worker, profile-service,
  contracts, onboarding submit, real targets. Covers the original phases 1–3.
- **Phase 2 (as executed):** dynamic Profile/Home from `GET/PATCH /v1/profile`
  with per-user cache, and the AI orchestrator foundation: `ai-orchestrator`
  service (API + worker), plan request outbox in profile-service, internal AI
  context API, provider adapter (Groq + mock), deterministic safety rules, plan
  status on Home. Report: `docs/reports/PHASE_2_PROFILE_HOME_AI_REPORT.md`.

## Exact next phase

**Phase 3 — Nutrition and Workout services.** Create `nutrition-service` and
`workout-service` as plan owners (contracts in doc 05 §Plan ownership): accept
plan proposals from the orchestrator, let the user accept or reject them
(ADR-007), and back the meal log and workout session screens with real APIs.
Before that, an authorized live Groq evaluation run (small, budget-capped) to
record real-provider pass rates against the safety rules.
