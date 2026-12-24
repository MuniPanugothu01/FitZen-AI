# 15 — Architecture Decisions and Risks

Format: lightweight ADRs. Status values: Accepted (for Phase 0 review), Proposed,
Deferred.

## ADR-001 Microservices behind an API gateway (Accepted, product owner decision in Phase 1)

Supersedes the original "modular monolith plus worker" proposal.

- **Context:** the product owner requires a genuine microservices architecture.
- **Decision:** independently deployable Node/TypeScript services under
  `backend/services/*`, each owning its own MongoDB database and models; a
  gateway (`backend/gateway`) that only routes, verifies access tokens, checks
  session revocation, rate-limits and maps errors (no business logic).
  Services listen on private interfaces and require a short-lived internal
  token from the gateway. Shared code (`backend/shared`) is infrastructure
  only (HTTP, logging, Redis, queue helpers); no shared Mongoose models.
  Phase 1 ships `auth-service` (+ its BullMQ worker) and `profile-service`.
- **Consequences:** more processes to run, deploy and observe; no
  cross-service transactions (cross-service effects go through events/queues);
  contracts in `packages/contracts` are the only coupling.
- **Rejected:** a single API process (product owner requirement), serverless
  functions only (cold starts and long AI/vision jobs).

## ADR-002 MongoDB as primary database (Accepted for review)

- **Decision:** MongoDB 7 replica set with Mongoose and `$jsonSchema` validators.
- **Why:** document-shaped data (meals with items, plans with days, chats),
  flexible schema evolution, geospatial queries for trainers, transactions for
  the outbox.
- **Trade-off:** weaker relational guarantees; mitigated with validators, owned
  collections and versioned targets.
- **Rejected:** PostgreSQL (also valid; chosen against because the brief
  specified MongoDB collections).

## ADR-003 Redis + BullMQ for queues (Accepted for review)

- Redis already needed for rate limits, idempotency and AI budgets; BullMQ gives
  retries, delays, repeatable jobs and DLQ patterns without another broker.
- Revisit (Kafka / managed queues) only above ~1,000 events/s.

## ADR-004 Transactional outbox (Accepted for review)

- Guarantees events are published if and only if the business write commits.

## ADR-005 Monorepo with shared contracts (Accepted, confirmed by product owner)

- `backend/` and `packages/contracts/` live in this repo. Shared Zod schemas keep
  the app and backend aligned (the onboarding alignment requirement).

## ADR-006 Three agents plus a vision workflow (Accepted for review)

- Router + Nutrition Coach + Fitness Coach + General Support; Food Vision is a
  deterministic pipeline (doc 04).

## ADR-007 Propose, validate, confirm for sensitive changes (Accepted for review)

- AI can only create proposals; deterministic rules validate; the user accepts.
  Applies to calorie/macro targets, goals, diet, allergies, health conditions,
  injuries, birth date and workout plans.

## ADR-008 Server-state library in the app (Decided in Phase 2: custom hook layer)

- Options were TanStack Query and a small custom hook layer.
- Decision: custom layer for now. `ProfileProvider` (`app/src/features/profile/context`)
  and `usePlanStatus` (`app/src/features/home/hooks`) keep state keyed by user id,
  drop stale responses with a request sequence number, and confirm writes on the
  server before changing local state. Only two resources exist, so a new
  dependency is not worth it yet.
- Revisit when meals/workouts add list pagination or several screens share
  mutations (Phase 4/5). Moving to TanStack Query then is contained to these files.

## ADR-009 Provider-neutral LLM adapter (Accepted; Groq first, implemented in Phase 2)

- `LlmProvider` interface in `backend/services/ai-orchestrator/src/providers`
  with `generateStructured` (strict JSON schema output). Adapters: `GroqProvider`
  (fetch, no SDK) and `MockProvider` (deterministic demo plans for dev/CI).
  OpenAI is a future adapter behind the same interface; no account or calls.
- Default Groq model `openai/gpt-oss-20b` (verified on Groq docs Dec 2026:
  production model, strict `json_schema` support, $0.17 / $0.36 per million
  input/output tokens). `reasoning_effort: low`, `include_reasoning: false`.
- Paid calls need two switches: `AI_PROVIDER=groq` and `AI_LIVE_CALLS_ENABLED=true`
  (plus `GROQ_API_KEY`, backend only). `mock` is refused in production.
- No real-provider run has been made yet; see the Phase 2 report.

## ADR-012 Agent orchestration framework (Accepted in Phase 2: none for now)

- Evaluated LangGraph.js (graph state machine, checkpointers, human-in-the-loop)
  and Mastra (agents, workflows, tools, memory, evals; bundles its own server
  and storage adapters).
- Phase 2 workflow is two sequential steps (nutrition, workout) behind
  deterministic eligibility and validation. BullMQ already gives durability,
  retries with jittered backoff, a dead-letter set and idempotent job ids.
  A framework would add a second state store and dependency surface without
  removing code.
- Decision: plain TypeScript workflow (`planWorkflow.ts`) plus the `PlanAgent`
  interface. Agents get no tools and no data access.
- Revisit for the AI coach (multi-turn, tool calls, approvals). LangGraph.js is
  the first candidate there because its checkpointing maps to ADR-007 proposals;
  Mastra if we want its eval and memory tooling. At most one will be adopted.

## ADR-013 Per-user service tokens for AI context (Accepted in Phase 2)

- The orchestrator never reads MongoDB. It fetches a minimal, purpose-bound
  context from `GET /internal/v1/users/:userId/ai-context?purpose=plan_generation`
  on profile-service.
- Token: HS256 with `AI_CONTEXT_SECRET` (shared only by these two services,
  must differ from the gateway secret), issuer `fitzen-ai-orchestrator`,
  audience `profile-service`, scope `profile:ai-context:read`, subject = the one
  user, 60 s lifetime. Profile-service rejects a token whose subject differs
  from the path user (403).
- The context holds no name, birth date, body measurements, free-text allergy
  note or raw health conditions; health appears only as coarse flags and only
  with consent. The gateway does not route `/internal/*` and strips
  `x-service-auth` from client requests.

## ADR-014 AI meal photos (Accepted in Phase 2, live calls off by default)

- After a plan run is ready, the plan processor queues `plan.images`
  (`images-<planJobId>`, 3 attempts, 30 s jittered backoff) on the `ai-plan`
  queue. Photos never block or fail the plan itself.
- The prompt is built only from the meal's title, description and ingredients
  (`food-photo-v1`), sanitised and length-capped; no user data is sent.
- Provider: Gemini image generation through the Interactions API
  (`gemini-3.1-flash-lite-image`, 1K JPEG, `store: false`). OpenAI is not
  used. `AI_IMAGE_PROVIDER=none|mock|gemini`; gemini also needs
  `GEMINI_API_KEY` and `AI_LIVE_CALLS_ENABLED=true`; mock is refused in production.
- Budgets: per-day global and per-user image counts plus an estimated cost per
  image counted against `AI_DAILY_COST_BUDGET_USD`, and a provider RPM cap.
- Storage: `plan_images` in `fitzen_ai` (one per run and slot). Served by
  `GET /v1/ai/plan/images/:imageId` to the owner only (others get 404), with
  immutable private caching. The gateway relays image bytes unchanged.
- The app shows a photo only when one exists; otherwise the meal card keeps
  its default photo.

## ADR-015 Media library service with signed Cloudinary uploads (Accepted)

- **Context:** personal meal, progress and workout media needs private storage
  without putting binaries in MongoDB or Cloudinary secrets in the Expo app.
- **Decision:** add independently deployable `media-service` on port 4006 with
  database `fitzen_media`. The app requests a signed upload intent, uploads
  directly to Cloudinary, then confirms. Profile avatars and social post photos
  keep their existing owning services and routes.
- **Consequences:** one more process and database; gateway stays a proxy.
  Authenticated Cloudinary delivery URLs are minted per request and not stored.
- **Rejected:** routing video bytes through the gateway; storing files on disk;
  giving the AI orchestrator a media-library credential.

## ADR-010 Hosting provider and region (Deferred to Phase 9)

- Shortlist: Render, Railway, Fly.io, AWS ECS Fargate, GCP Cloud Run; MongoDB
  Atlas; region near the main user base.

## ADR-011 Canonical metric units and backend enums (Accepted, implemented in app)

- Backend stores kg/cm only; `unitSystem` is a display preference. Diet id
  `everything` was renamed to `non_vegetarian` in the app so enums are identical
  on both sides.

## Risk register

| ID | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R-1 | AI gives unsafe nutrition advice | Medium | High | Safety rules, floors, eval suite, medical templates, human-readable proposals |
| R-2 | AI cost overrun | Medium | Medium | Per-user budgets, caching, cheaper fallback model, alerts |
| R-3 | Food vision accuracy too low | High | Medium | User confirmation, catalogue matching, confidence thresholds |
| R-4 | Health data breach | Low | High | Field encryption, least privilege, redaction, audits |
| R-5 | Scope creep across 15 services | High | Medium | Phase gates, modular monolith |
| R-6 | Frontend/backend contract drift | Medium | Medium | Shared Zod contracts, contract tests, single payload builder |
| R-7 | 4-digit OTP brute force | Medium | Medium | Attempt limits, rate limits; move to 6 digits |
| R-8 | Native module additions need new builds | High | Low | Batch native changes; fingerprint runtime versions |
| R-9 | Minors using the app | Medium | High | Age gate, conservative rules, guardian flow for bookings |
| R-10 | Regulatory (GDPR / DPDP) gaps | Medium | High | Consent records, export/delete, residency decision |
| R-11 | Single developer bus factor | Medium | Medium | These docs, ADRs, CI checks |
