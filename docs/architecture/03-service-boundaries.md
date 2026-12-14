# 03 — Service Boundaries

All 15 logical services below are **Proposed**. They are modules inside the modular
monolith (doc 02). A module owns its collections; other modules access its data only
through its service interface or its events — never by querying its collections.

## 1. Logical services

| # | Service | Owns (responsibility) | Owns (data) | API surface (doc 07) |
| --- | --- | --- | --- | --- |
| 1 | auth | Registration, login, OTP, refresh tokens, sessions | `users` (credentials part), `sessions`, `otp_codes` | `/v1/auth/*` |
| 2 | users | Account profile (name, phone, username, avatar), settings | `users` (profile part), `user_profiles` | `/v1/me`, `/v1/me/settings` |
| 3 | onboarding | Capturing and validating onboarding answers | `onboarding_responses` | `/v1/onboarding` |
| 4 | nutrition | Calorie/macro engine, versioned targets | `nutrition_targets` | `/v1/me/targets` |
| 5 | meals | Food catalogue, meal logs, custom meals, daily totals | `foods`, `meal_logs`, `custom_meals` | `/v1/foods`, `/v1/meals`, `/v1/custom-meals` |
| 6 | food-vision | Photo upload, recognition workflow, confirmation | `food_scans` | `/v1/food-scans` |
| 7 | workouts | Plans, sessions, adaptive adjustments | `workout_plans`, `workout_sessions` | `/v1/workouts/*` |
| 8 | progress | Body metrics, progress photos, stats aggregation | `body_metrics`, `progress_photos` | `/v1/progress/*`, `/v1/stats` |
| 9 | ai-orchestrator | Request routing, agent prompts, conversations | `ai_conversations`, `ai_messages` | `/v1/ai/chat` |
| 10 | ai-tools | Tool gateway, tool permissions, proposals | `ai_tool_calls`, `ai_proposals` | `/v1/ai/proposals` |
| 11 | coach-marketplace | Trainer listings, profiles, search, coach hub links | `trainers` | `/v1/trainers` |
| 12 | booking | Booking requests, status lifecycle | `bookings` | `/v1/bookings` |
| 13 | notifications | In-app notifications, push tokens, reminders | `notifications`, `push_tokens` | `/v1/notifications` |
| 14 | media | Signed upload URLs, image processing, deletion | object storage keys (metadata in owning module) | `/v1/media/upload-url` |
| 15 | admin-audit | Audit log, consents, data export/deletion, admin ops | `audit_logs`, `consents`, `data_requests` | `/v1/privacy/*`, `/admin/*` |

## 2. Grouping into 5 deployable modules

```mermaid
flowchart TB
  subgraph identity [IdentityModule]
    auth[auth]
    users[users]
    adminAudit[admin-audit]
  end
  subgraph health [HealthProfileModule]
    onboarding[onboarding]
    nutrition[nutrition]
    progress[progress]
  end
  subgraph tracking [TrackingModule]
    meals[meals]
    foodVision[food-vision]
    workouts[workouts]
  end
  subgraph ai [AiModule]
    orchestrator[ai-orchestrator]
    tools[ai-tools]
  end
  subgraph engagement [EngagementModule]
    marketplace[coach-marketplace]
    booking[booking]
    notifications[notifications]
    media[media]
  end
  onboarding -->|"onboarding.completed"| nutrition
  meals -->|"meal.logged"| notifications
  tools -->|"service calls only"| nutrition
  tools --> meals
  tools --> workouts
  tools --> marketplace
  booking -->|"booking.created"| notifications
```

All five run in the same API process; long-running consumers run in the worker
process. The grouping decides code ownership and future extraction units.

## 3. Dependency rules

1. Modules call each other only through exported service interfaces
   (`modules/<name>/index.ts`). Lint rule `no-restricted-imports` blocks deep imports.
2. Cross-module side effects use events (doc 08), never shared writes.
3. `ai-tools` is the **only** path from the AI to data. It calls service interfaces
   with the authenticated user's id; it never receives a database handle (doc 04).
4. `nutrition` is the only writer of `nutrition_targets`.
5. `admin-audit` subscribes to every security-relevant event.

## 3a. As built (Phase 2)

ADR-001 superseded the single-process grouping above: services are separate
processes behind the gateway. Current owners:

| Service | Port | Owns | Database |
| --- | --- | --- | --- |
| gateway | 8080 | routing, access-token check, rate limits (no business logic) | none |
| auth-service (+ worker 4011) | 4001 | accounts, sessions, codes, email jobs | `fitzen_auth` |
| profile-service | 4002 | profile, onboarding, targets, plan request outbox, AI context API | `fitzen_profiles` |
| ai-orchestrator (API + worker 4013) | 4003 | plan runs (proposals), provider calls, budgets | `fitzen_ai` |

Rules added in Phase 2:

- The orchestrator reads user data only through profile-service's internal
  AI context API with a per-user service token (ADR-013). It has no handle on
  `fitzen_profiles`.
- Profile-service remains the only owner of profile and onboarding data and
  the only calculator of calorie/macro targets.
- Plans live in `fitzen_ai.plan_runs` as proposals until `nutrition-service`
  and `workout-service` exist; those services will own accepted plans (doc 05
  §5). No placeholder services were created.

## 4. When to extract a module into its own service

Extract only when at least one is true and measured:

- It needs a different scaling profile (e.g. food-vision GPU or > 50% of CPU).
- It needs a different release cadence or team ownership.
- Its failure must be isolated for availability (e.g. AI provider outages).

First likely candidates: `food-vision` worker, then `ai-orchestrator`.
