# Phase 1 — Authentication and Onboarding Backend: Report

Date: 2026-12-10. Scope: authentication, the complete onboarding backend, and
the frontend wiring for both, built as microservices behind an API gateway.

Each item below is labelled with one of four states:

- **Implemented and tested**: code exists and automated tests or the recorded live run exercise it.
- **Implemented, not device-tested**: code exists, typechecks and bundles, but has not been run on a phone or simulator in this phase.
- **Scaffolded**: files exist but were not run (for example Docker Compose).
- **Planned**: not started.

## 1. Repository structure

```
backend/
  gateway/                  public entry point (port 8080)
  services/auth-service/    users, sessions, OTPs, email jobs (4001) + BullMQ worker (health 4011)
  services/profile-service/ onboarding drafts, profiles, consent, calorie targets (4002)
  shared/                   infrastructure helpers only (HTTP, logging, Redis, queue, health)
  e2e/                      end-to-end tests through the gateway
  scripts/                  build, key generation, local infra, frontend smoke
  test-support/             isolated MongoDB + Redis for tests
packages/contracts/         Zod schemas + route table shared by app and backend
infrastructure/docker/      local/Compose/Atlas/Upstash runbook
infrastructure/monitoring/  health, logs, queue inspection notes
docker-compose.yml          mongo, redis, auth, auth-worker, profile, gateway
```

**The Expo app stays at the repository root**, not in `apps/mobile`. Moving it
would break the existing dev client, EAS configuration and Metro setup for no
functional gain. Metro and the app's TypeScript config exclude `backend/` and
`infrastructure/`. The app imports `@fitzen/contracts` through a tsconfig path
alias, which is verified by a successful `expo export --platform android`.

Each service owns its own database (`fitzen_auth`, `fitzen_profiles`) and its
own Mongoose models; no service reads another's database. The gateway only
routes, verifies tokens, checks revocation, rate-limits and maps errors.
ADR-001 (doc 15) was updated from "modular monolith" to this design.

## 2. What is implemented

### Auth service — implemented and tested

- Register, verify email (4-digit OTP), resend, login, refresh, logout,
  logout-all, `GET /me`, session list and revoke, forgot password, verify the
  reset code, reset password.
- argon2id hashing (19 MiB, t=2, p=1). Login runs a dummy hash for unknown
  emails, and register and forgot-password return the same response whether or
  not the account exists, so neither leaks which emails are registered.
- Access tokens are EdDSA JWTs with a 15-minute lifetime. Refresh tokens are
  opaque, stored only as a SHA-256 hash, and rotated atomically. Presenting an
  old refresh token revokes the whole session (`REFRESH_TOKEN_REUSED`).
- OTPs are HMAC-hashed, expire after 10 minutes and allow 5 attempts (the
  counter is incremented atomically before the code is compared). Sending has
  a 60-second cooldown and a cap of 5 per hour.
- A password reset is single-use and revokes every session.
- Zod validation, helmet, a CORS allowlist, request size limits and Redis rate
  limits.

### Email and queue — implemented and tested

- Codes are generated inside the worker. Job payloads contain only
  `{userId, bucket}`: no email, code or token.
- Without an email provider, a **development-only mailbox adapter** stores
  messages in `fitzen_auth.dev_mailbox` (1-hour TTL). It reports
  `delivered: false`, and `GET /v1/dev/mailbox?email=` only exists when
  `ENABLE_DEV_MAILBOX=true` outside production. Production startup refuses
  this adapter, so **production cannot start until a real email provider is
  added**.
- BullMQ proof (`npm run queue:proof`, 7 tests) covers adding a job,
  processing it, retrying with exponential backoff, a permanent failure for an
  invalid payload (`UnrecoverableError`), deterministic job ids
  (deduplication), and inspecting counts and states. `npm run queue:inspect`
  prints the live queue.
- There is only one queue (`auth-jobs`); no others were added.

### Profile service — implemented and tested

- `PUT /v1/onboarding` runs full contract validation, including cross-field
  rules, the age policy (under 13 is rejected; minors get limited deficits)
  and timezone checks.
- Health consent is required to store conditions or injuries (422
  `HEALTH_CONSENT_REQUIRED`), and consent events are recorded. Health lists
  and draft data are encrypted with AES-256-GCM, bound to the user id. Health
  values never appear in logs (checked with a log scan in tests and in the
  live run).
- Idempotency keys are scoped to user and route, kept for 24 hours, and replay
  the original result with an `Idempotent-Replayed: true` header. Reusing a key
  with a different body returns 409.
- Drafts: `GET/PUT /v1/onboarding/draft` (90-day TTL). Health fields are only
  kept with consent, and the draft endpoint returns 409 once onboarding is
  complete.
- Calorie targets are deterministic (Mifflin-St Jeor, `methodVersion: 1`) and
  stored with their method, BMR, TDEE, activity multiplier, goal adjustment,
  calorie floor flag, restrictions and assumptions. Nothing is defaulted
  silently, and no LLM is involved.
- `GET/PATCH /v1/profile` with an optimistic version check. Withdrawing
  consent clears the health lists.

### Gateway — implemented and tested

- An explicit route table with no wildcard proxying. EdDSA verification is
  pinned to the expected algorithm, issuer and audience.
- The Redis revocation check fails closed (503) if Redis is unreachable.
- Rate limits per IP, per IP on auth routes, and per user.
- Request ids, an 8-second upstream timeout (504), and 502 for an unreachable
  or misconfigured upstream. 5xx bodies from upstream are not passed through.
- Internal service authentication uses a fresh 60-second HS256 token per
  request. Incoming `x-internal-*`, `x-user-id` and `x-session-id` headers are
  stripped; forwarded headers are only trusted for the configured number of
  proxy hops.
- Internal services bind to `127.0.0.1`; only the gateway listens publicly.

### Mobile app — implemented and typechecked; the API logic was live-tested, the UI was not run on a device

- `app/src/lib/api/*` is the API layer:
  - The gateway URL comes from `EXPO_PUBLIC_API_URL`, otherwise from the Metro
    host's IP on port 8080.
  - Requests time out after 15 seconds.
  - Errors are typed and turned into friendly messages.
  - Refresh is single-flight: concurrent callers share one refresh request, so
    rotation cannot trip reuse detection.
  - A `TOKEN_EXPIRED` response triggers one retry. A rejected refresh signs the
    user out; a network failure keeps the session.
- Token storage:
  - The refresh token and public user are stored in **Expo SecureStore**
    (`AFTER_FIRST_UNLOCK`). The access token lives in memory only.
  - Refresh tokens never go to AsyncStorage.
- `AuthProvider` restores the session on launch. `app/index.tsx` keeps the
  branded loading screen up until the restore finishes, then routes:
  - signed out: to Welcome;
  - signed in with onboarding complete (confirmed by the server, or cached
    from an earlier server confirmation when offline): to Home;
  - otherwise: to Fitness Goal.
- The tabs redirect to Sign In when the session ends.
- Screens were wired, not redesigned:
  - Sign Up: password minimum raised to 8, contract validation, then the OTP
    screen.
  - OTP: two modes (verify email or reset password), resend with a 60-second
    cooldown, loading state.
  - Sign In: an unverified email goes to the OTP screen.
  - Forgot Password calls the API before showing the OTP screen.
  - A new Reset Password screen reuses the existing auth shell.
  - Settings logout revokes the session on the server, then clears local
    tokens.
  - The intro carousel now leads to sign-in when signed out.
- Onboarding:
  - The local draft (AsyncStorage) is kept and is now owned by a user. Another
    user's draft is discarded; answers given before sign-in are adopted.
  - The display name is prefilled from the account. An empty local draft
    resumes from the server copy.
  - Changes sync to the server after a 1.5-second debounce. Sync status is
    tracked separately from the local copy.
- All Set:
  - Next, Skip and the cards submit the validated payload with an idempotency
    key. The key is persisted per payload, so a retry after a lost response
    replays the result instead of writing twice.
  - A spinner and error text are shown. **Home opens only after the server
    confirms**, after which the local draft is cleared.

## 3. Evidence

| Check | Result |
| --- | --- |
| Backend tests (`backend: npm test`) | shared 8, gateway 23, auth 40 (33 API + 7 queue proof), profile 69, e2e 5, contracts 50: **195 passing** |
| Backend typecheck + production bundles | clean |
| App `npx tsc --noEmit` | clean |
| App `npx expo export --platform android` | bundle built (Metro resolves contracts, backend excluded) |
| App `npx expo lint` | new and changed files clean; 15 errors + 3 warnings remain in 8 files this phase did not touch (react-hooks compiler rules in sheets/rulers, unused vars) |
| Live run (local MongoDB service + portable Redis, all 5 processes) | every `/health/ready` 200; register → mailbox (`delivered=false`) → verify → submit 201 → retry replayed → refresh → profile 200 → logout → 401 |
| `npm run smoke:frontend` (the app's own conversion code against the live gateway) | 13/13: unverified login → `EMAIL_NOT_VERIFIED`, draft round-trip, idempotent submit + replay, draft closed after completion, reopen (refresh → status completed → profile, 1733 kcal), old refresh token rejected |
| Log scan | no passwords, emails, tokens, OTPs or health values in service logs |

**Acceptance criteria.** "Register, log in, complete onboarding, save to
MongoDB, close and reopen, retrieve the authenticated profile" is proven at
the API level by the e2e test and the smoke script. Reopening is simulated
there: only the refresh token survives, which is exactly what the app keeps in
SecureStore. **It has not been demonstrated on a device**, because the dev
client must be rebuilt first (section 5).

## 4. Scaffolded or unverified

- **Docker Compose and Dockerfiles** are written (only gateway port 8080 is
  published; Redis uses AOF; healthchecks are defined) but were **not run**,
  because Docker is not installed on this machine. Everything was verified with
  the local fallback (`npm run infra:local`) instead.
- **Upstash and Atlas** configuration is prepared (TLS required for
  `*.upstash.io`, REST URLs rejected, one database user per service, IP
  allowlist) and documented in `infrastructure/docker/README.md`. Neither was
  connected, and no cloud resources were created.
- **Production durability is not claimed.** Backups, restore drills and Redis
  persistence in a hosted environment have not been verified.

## 5. Required follow-ups

1. **Rotate the Atlas and Upstash credentials** that were pasted into the
   Phase 1 request. They were not written to any file, but they should be
   treated as exposed.
2. **Rebuild the dev client** (`npx expo run:android` or
   `npx eas-cli@latest build --profile development`). `expo-secure-store` is a
   new native module; until the rebuild, the app falls back to in-memory
   storage, so sessions do not survive an app restart.
3. **Phone access to the gateway.** The phone reaches the gateway at
   `http://<PC LAN IP>:8080`, which needs a Windows firewall rule for port 8080
   (see the infrastructure README). Alternatively, set `EXPO_PUBLIC_API_URL`.
4. **Reading codes in development:** start the backend with
   `ENABLE_DEV_MAILBOX=true` and open
   `http://localhost:8080/v1/dev/mailbox?email=you@example.com`. Codes are
   never returned to the app.
5. **Email provider:** add a real one before any production deploy.
6. **Strict refresh after a lost response.** If a refresh response is lost
   after the server rotated the token, the next refresh presents the old token
   and the session is revoked as suspected reuse, so the user must sign in
   again. This is a deliberate security trade-off; a short grace window is a
   possible future change.
7. **Existing local MongoDB.** A MongoDB Windows service already listens on
   `127.0.0.1:27017` with unrelated databases. FitZen only created
   `fitzen_auth` and `fitzen_profiles`; tests use an in-memory server.
8. **Lint debt.** The pre-existing lint errors listed in section 3 are outside
   this phase's scope.

## 6. Planned (not in this phase)

Nutrition, workouts, AI agents, food vision, coach marketplace, bookings,
payments, notifications, a profile-edit UI, account deletion and export,
production email/SMS providers, hosted deployment, metrics and tracing
backends.

## 7. Running it locally

```bash
cd backend
npm run setup            # installs backend + contracts dependencies
npm run keys:generate    # writes backend/.env with fresh dev keys (gitignored)
npm run infra:local      # reuses local MongoDB/Redis or starts them
npm run dev:auth & npm run dev:auth-worker & npm run dev:profile & npm run dev:gateway
npm test                 # isolated in-memory MongoDB + private Redis
npm run smoke:frontend   # needs the gateway running
```
