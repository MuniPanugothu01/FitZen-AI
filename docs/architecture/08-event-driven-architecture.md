# 08 — Event-Driven Architecture

Status: **Proposed**.

## 1. Why events

Modules must not write each other's data (doc 03). Side effects such as
recalculating targets, sending notifications or writing audit entries happen
asynchronously through events so the request path stays short and failures are
retried.

## 2. Transactional outbox

```mermaid
sequenceDiagram
  participant Api
  participant Mongo
  participant Relay as OutboxRelay
  participant Redis as BullMQ
  participant Worker
  Api->>Mongo: start transaction
  Api->>Mongo: write business document
  Api->>Mongo: insert outbox_events status=pending
  Api->>Mongo: commit
  loop every 500 ms or change stream
    Relay->>Mongo: claim pending events (findOneAndUpdate)
    Relay->>Redis: add job (jobId = eventId)
    Relay->>Mongo: mark published
  end
  Redis->>Worker: deliver job
  Worker->>Worker: idempotency check (processed_events)
  Worker->>Mongo: apply side effect
```

- The relay runs inside the worker process and uses a MongoDB change stream with a
  polling fallback.
- `jobId = eventId` makes BullMQ deduplicate re-published events.
- Consumers record `(consumer, eventId)` in `processed_events` (TTL 7 days) so
  each side effect happens at most once.

## 3. Event envelope

```json
{
  "id": "evt_01H...",
  "type": "onboarding.completed",
  "version": 1,
  "occurredAt": "2026-12-10T04:30:00Z",
  "aggregateId": "user_...",
  "actor": { "type": "user", "id": "user_..." },
  "payload": {}
}
```

Payloads carry ids and minimal fields, never raw health data.

## 4. Event catalogue

| Event | Producer | Consumers | Effect |
| --- | --- | --- | --- |
| user.registered | auth | notifications, admin-audit | Welcome email, audit |
| onboarding.completed | onboarding | nutrition, workouts, admin-audit | Compute target v1, generate first workout plan |
| profile.updated | users | nutrition (if weight/goal fields), admin-audit | Re-evaluate targets |
| target.changed | nutrition | notifications, admin-audit | Notify user, audit |
| meal.logged | meals | progress, notifications | Update daily aggregates, goal nudges |
| scan.requested | food-vision | food-vision worker | Run recognition |
| scan.completed | food-vision | notifications | "Your scan is ready" |
| weight.recorded | progress | nutrition | Create recalculation proposal when drift > 2 kg |
| workout.completed | workouts | progress, notifications | Streaks, stats |
| ai.proposal.created | ai-tools | notifications, admin-audit | In-app prompt |
| ai.proposal.decided | ai-tools | nutrition / workouts, admin-audit | Apply on accept |
| booking.created | booking | notifications, admin-audit | Notify trainer and user |
| booking.status_changed | booking | notifications | Notify user |
| privacy.export_requested | admin-audit | privacy worker | Build export archive |
| privacy.delete_requested | admin-audit | all modules | Delete user data after 30 days grace |

## 5. Queues

| Queue | Concurrency per worker | Retry | Notes |
| --- | --- | --- | --- |
| events.default | 20 | 5 attempts, exponential 2 s to 5 min | Most consumers |
| food-scans | 4 | 3 attempts | Calls the vision provider; rate limited |
| notifications | 20 | 5 attempts | Expo push, email |
| privacy | 1 | 10 attempts | Long-running exports/deletes |
| scheduled | 1 | 3 attempts | Reminders, proposal expiry, cleanup (repeatable jobs) |

Failed jobs after the last attempt go to a **dead-letter queue** (`<queue>.dlq`),
raise an alert (doc 11) and can be replayed from the admin console.

### 5a. Implemented queues (Phase 1–2)

| Queue | Producer | Consumer | Retry | Notes |
| --- | --- | --- | --- | --- |
| `auth` | auth-service | auth worker | 5 attempts, exponential from 5 s | Verification and reset emails |
| `ai-plan` | profile-service relay (onboarding), ai-orchestrator (regenerate) | ai worker | 3 attempts, exponential 15 s with ±50 % jitter (`PLAN_JOB_OPTIONS`) | Job id `plan-<userId>-v<profileVersion>-a<sequence>`; payload holds ids only |

`ai-plan` uses a minimal transactional outbox: `submitOnboarding` writes
`planRequest {status: pending}` in the same document update as the profile; a
relay in profile-service publishes pending markers every 2 s and marks them
`enqueued`. A crash between publish and mark re-publishes the same job id,
which BullMQ ignores, and the worker's run-per-job-id check makes redelivery a
no-op. Only the first onboarding creates a request; profile edits do not (the
app shows "profile changed" and offers a new plan).

Dead letters: exhausted `ai-plan` jobs stay in BullMQ's failed set for 7 days
(`removeOnFail`) and the run is marked `failed` with a safe message. A separate
`.dlq` queue and alerting are not built yet.

## 6. Ordering and consistency

- Per-user ordering is not guaranteed across queues; consumers read the current
  state instead of trusting event order (e.g. the nutrition consumer recalculates
  from the latest profile).
- The API returns after commit; the app polls or receives a push for async
  results (food scans, new targets after onboarding). Target v1 is also computed
  synchronously in `PUT /onboarding` so the home screen never shows an empty
  target.
