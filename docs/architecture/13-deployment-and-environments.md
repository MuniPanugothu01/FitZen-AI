# 13 — Deployment and Environments

Status: app build profiles in `eas.json` are **Implemented** (development,
preview, production). Everything else is **Proposed**.

## 1. Environments

| Environment | Backend | Data | AI provider | App build |
| --- | --- | --- | --- | --- |
| local | `docker compose` (API, worker, MongoDB, Redis, MinIO) | Seed fixtures | MockLlmProvider | Dev client (`npx expo run:android` / `eas build --profile development`) |
| development | Shared cloud instance (free/low tier) | Synthetic data | Mock by default; real provider only with approval | `development` profile |
| staging | Production-like, smaller | Anonymised synthetic data | Real provider, low budget | `preview` profile, `staging` update channel |
| production | Doc 09 §2 | Real user data | Real provider | `production` profile, `production` channel |

## 2. Configuration

- Backend: 12-factor env vars validated at boot with Zod (`MONGO_URI`,
  `REDIS_URL`, `JWT_PRIVATE_KEY`, `LLM_PROVIDER`, `LLM_API_KEY`, `S3_*`, ...).
  Missing config fails fast.
- App: `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_ENV` per EAS profile (`env` block in
  `eas.json`). No secrets in the app bundle.

## 3. CI/CD

```mermaid
flowchart LR
  pr[PullRequest] --> checks[LintTypecheckUnitContract]
  checks --> integration[IntegrationTests]
  integration --> merge[MergeToMain]
  merge --> image[BuildBackendImage]
  image --> stagingDeploy[DeployStaging]
  stagingDeploy --> smoke[SmokeAndE2E]
  smoke --> approval[ManualApproval]
  approval --> prodDeploy[DeployProductionRolling]
  merge --> easUpdate[EasUpdateStagingChannel]
```

- Backend: container image per commit, rolling deploy with health checks
  (`/healthz` liveness, `/readyz` checks Mongo + Redis), automatic rollback on
  failed readiness.
- Database migrations: forward-only scripts (`migrate-mongo`), run as a release
  step before the new version receives traffic; must be backward compatible with
  the previous API version.
- App: JS-only changes ship via `eas update` to the matching channel; native
  changes (e.g. adding `expo-secure-store`) require a new build and a
  `runtimeVersion` bump (policy `fingerprint`).

## 4. Release rules

- API stays backward compatible with the last 2 published app versions.
- Feature flags (simple Mongo-backed config, cached in Redis) for AI features and
  marketplace booking.
- Production deploys only during staffed hours; on-call owner named per release.
