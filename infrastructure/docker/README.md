# FitZen AI backend — local infrastructure and deployment configuration

All commands are PowerShell, run from the repository root unless stated otherwise.

## Processes

| Process | Command (dev) | Port | Exposure |
| --- | --- | --- | --- |
| API gateway | `npm run dev:gateway --prefix backend` | 8080 | Public (the only port the app uses) |
| auth-service | `npm run dev:auth --prefix backend` | 4001 | Loopback / private network only |
| auth worker | `npm run dev:auth-worker --prefix backend` | 4011 (health only) | Loopback only |
| profile-service | `npm run dev:profile --prefix backend` | 4002 | Loopback / private network only |
| MongoDB | `npm run infra:local --prefix backend` (local) or Atlas `mongodb+srv://` URIs | 27017 / Atlas | Loopback or Atlas |
| Redis | Upstash REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) | HTTPS | Upstash |

Databases: `fitzen_auth` (auth-service only) and `fitzen_profiles` (profile-service only). No service reads another service's database.

## First-time setup

```powershell
cd backend
npm run setup            # installs packages/contracts and backend workspaces
npm run keys:generate    # writes backend/.env with fresh dev secrets (gitignored)
```

`keys:generate` refuses to overwrite an existing `.env`. Use `npm run keys:generate -- --force` to rotate the dev secrets (this signs every dev user out).

## Option A — Docker Compose (recommended once Docker Desktop is installed)

```powershell
docker compose up --build          # auth, auth-worker, profile, gateway, AI, social, nutrition
docker compose ps                  # health status of every container
docker compose logs -f auth-worker
docker compose down                # stop
```

Only the gateway publishes a port (`8080`). Internal services are not reachable from the host or the LAN. MongoDB and Redis come from `backend/.env` (Atlas + Upstash REST).

> Status: the Compose file and Dockerfiles are written but have **not been run** on this machine yet, because Docker is not installed. Re-verify with the commands above after installing Docker Desktop.

## Option B — Local without Docker (verified on Windows)

1. Redis: set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in `backend/.env`. No local Redis process is started.
2. MongoDB: if a MongoDB service already listens on `127.0.0.1:27017` it is used as-is. Otherwise `infra:local` starts a `mongod` from `mongodb-memory-server` with persistent data in `backend/.data/mongo`. If every `*_MONGO_URI` is a remote Atlas URI, local MongoDB is not started.

Open one terminal per process:

```powershell
cd backend
npm run infra:local       # terminal 1: local Mongo only when URIs are loopback (Ctrl+C stops it)
npm run dev:auth          # terminal 2
npm run dev:auth-worker   # terminal 3
npm run dev:profile       # terminal 4
npm run dev:gateway       # terminal 5
```

`npm run dev:all` exits if Upstash REST credentials are missing. Rate limits,
session revocation, and queues use Upstash over HTTPS; `/health/ready` reports
that dependency as unhealthy when the REST ping fails.

Check health:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/health/ready   # gateway + upstream checks
Invoke-RestMethod http://127.0.0.1:4001/health/ready   # auth-service
Invoke-RestMethod http://127.0.0.1:4002/health/ready   # profile-service
Invoke-RestMethod http://127.0.0.1:4011/health/ready   # auth worker
```

### Using the app on a phone

The Expo app calls the gateway at `EXPO_PUBLIC_API_URL`, or, if that is unset, at the dev machine's LAN IP on port 8080 (derived from the Expo dev server host). Allow inbound TCP 8080 in Windows Defender Firewall for private networks:

```powershell
New-NetFirewallRule -DisplayName "FitZen gateway (dev)" -Direction Inbound -Protocol TCP -LocalPort 8080 -Profile Private -Action Allow
```

### Reading verification codes in development

No email provider is configured, so the worker uses the **dev-mailbox adapter**: messages are stored in `fitzen_auth.dev_mailbox` for one hour and are **not delivered**. While `ENABLE_DEV_ROUTES=true` and `ENABLE_DEV_MAILBOX=true` (both refused when `NODE_ENV=production`):

```powershell
Invoke-RestMethod "http://127.0.0.1:8080/v1/dev/mailbox?email=you@example.com"
```

The response always says `"delivered": false`. The mobile app never receives codes from the API.

## Tests

```powershell
cd backend
npm test             # shared, gateway, auth, profile, e2e, contracts
npm run queue:proof  # queue add / process / retry / inspect proof only
npm run queue:inspect  # counts and recent jobs on the live auth-jobs queue
```

Tests start their own throwaway MongoDB (mongodb-memory-server) and an in-process Redis store, so they never touch development data or the live Upstash database.

## Upstash Redis

Set in `backend/.env` (never commit real values):

```
UPSTASH_REDIS_REST_URL=https://<name>.upstash.io
UPSTASH_REDIS_REST_TOKEN=<token>
```

Startup requires an `https://` REST URL. Use separate Upstash databases for development and production. Workers poll over REST; keep the idle poll interval in mind for command quota.

## Switching to MongoDB Atlas (deployment)

Configuration is environment-only; nothing in the repo references a cluster.

```
AUTH_MONGO_URI=mongodb+srv://<auth-user>:<password>@<cluster>/?retryWrites=true&w=majority
AUTH_MONGO_DB=fitzen_auth
PROFILE_MONGO_URI=mongodb+srv://<profile-user>:<password>@<cluster>/?retryWrites=true&w=majority
PROFILE_MONGO_DB=fitzen_profiles
```

Required production settings:

- **One database user per service**, each with `readWrite` on its own database only (`fitzen_auth` for auth-service, `fitzen_profiles` for profile-service). No `atlasAdmin`, no `readWriteAnyDatabase`.
- **Network access**: allow only the egress IPs of the deployment (or use private endpoints / VPC peering). Never `0.0.0.0/0` in production.
- **Separate projects or clusters** for development and production; never point dev at production data.
- Enable **backups** (continuous cloud backup) and test a restore before claiming durability.
- Rotate any credential that has ever been pasted into chat, a ticket or a commit.

Collections create their indexes on startup (`Model.init()`); for production consider building indexes in a migration step instead.

## Production checklist (not yet done)

- Real email provider adapter (SES, Postmark, etc.). Production startup currently **fails on purpose** because `EMAIL_PROVIDER=dev-mailbox` is refused in production.
- TLS termination in front of the gateway; set `TRUST_PROXY_HOPS` to the number of trusted proxies.
- Secrets from a secret manager; JWT key rotation procedure.
- Centralised logs and alerting (see `infrastructure/monitoring/README.md`).
