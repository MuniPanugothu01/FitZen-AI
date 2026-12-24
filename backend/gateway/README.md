# FitZen API Gateway

Public entry point for the Expo app. It authenticates, rate-limits, and forwards. It does not own MongoDB data or Cloudinary credentials.

## Run (Windows PowerShell)

From `backend/`, with `backend/.env` filled in:

```powershell
npm run infra:local
npm run dev:auth
npm run dev:auth-worker
npm run dev:profile
npm run dev:ai
npm run dev:ai-worker
npm run dev:social
npm run dev:nutrition
npm run dev:gateway
```

Or start the whole stack:

```powershell
cd backend
npm run dev:all
```

Gateway: `http://127.0.0.1:8080`  
Liveness: `GET /health/live` or `GET /health`  
Readiness: `GET /health/ready` or `GET /ready`

## Layout

- `src/server.ts` — process start and shutdown (`src/main.ts` re-exports it)
- `src/app.ts` — middleware composition
- `src/config/` — env validation split by app, CORS, Redis, security, services, rate limits
- `src/middlewares/` — auth, authorization, rate limits, request IDs, logging, errors, security, validation
- `src/routes/` — versioned public route tables
- `src/services/` — upstream clients
- `src/lib/` — Redis, cache, HTTP forwarding, token verification, logger, errors

Shared Redis, logging, security headers, rate limits, and errors live in `@fitzen/backend-shared`. Redis is Upstash REST (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`).

## Media and workouts

There is no separate media or workout service. Profile avatars and social photos are owned by those services, which hold Cloudinary credentials. Workout plans are served by the AI orchestrator under `/v1/ai/plan`.

## Rate limits

Limits are stored in Redis. If Redis is unavailable, gateway requests fail closed (`503`) instead of becoming unrestricted.

## Production notes

Set `NODE_ENV=production`, Upstash REST credentials, JWT public key, internal auth secret, and service URLs. Do not put Cloudinary, MongoDB, or Upstash secrets in Expo `EXPO_PUBLIC_*` variables.
