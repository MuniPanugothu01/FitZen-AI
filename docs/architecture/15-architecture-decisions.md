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

## ADR-008 Server-state library in the app (Deferred to Phase 2)

- Options: TanStack Query vs a small custom hook layer. Decide when the first
  API screen is built.

## ADR-009 Provider-neutral LLM adapter (Accepted for review)

- No vendor lock-in; vendor chosen in Phase 6 after offline evals and a cost
  review. Mock provider for local, CI and load tests.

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
