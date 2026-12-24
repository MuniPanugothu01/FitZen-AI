# Deployment guide

This repository is prepared for independent frontend and backend deployment.
No provider-specific backend configuration or credentials are committed.

## Expo web on Vercel

The Expo SDK 58 app exports successfully for web. `app/app.json` selects the
single-page web output because coach and trainer profile routes use dynamic
IDs. The Vercel rewrite serves `index.html` for client-side routes.

Create a Vercel project connected to this repository with:

- **Root Directory:** `app`
- **Include source files outside the Root Directory:** enabled, because the
  app imports the shared `packages/contracts` package.
- **Install Command:** `npm ci`
- **Build Command:** `npm run build:web`
- **Output Directory:** `dist`
- **Environment variable:** `EXPO_PUBLIC_API_URL=https://<public-gateway-origin>`
  for Production, Preview, and Development as appropriate.

The app's `postinstall` installs the shared contracts package's runtime
dependencies next to its source. Metro resolves imports from that real
shared-package source path, so this makes `zod` resolvable there during Vercel
and EAS bundling. These build settings are also in `app/vercel.json`.
`EXPO_PUBLIC_*` values are
embedded in the client bundle and must contain only public values. Never put
database, Redis, signing, email, or AI provider credentials in the Vercel app.
The Vercel build exports the frontend only; it does not start or bundle backend
services. Android and iOS remain EAS builds from `app/`. The Android EAS
pre-install hook installs SDK CMake 3.31.6, required by this app's React Native
native modules.

## Backend services

Each API has a separate root-context Dockerfile. Build from the repository root
so the Dockerfile can include `packages/contracts` and backend shared code:

```powershell
docker build -f backend/gateway/Dockerfile -t fitzen/gateway .
docker build -f backend/services/auth-service/Dockerfile -t fitzen/auth-service .
docker build -f backend/services/profile-service/Dockerfile -t fitzen/profile-service .
docker build -f backend/services/ai-orchestrator/Dockerfile -t fitzen/ai-orchestrator .
docker build -f backend/services/social-service/Dockerfile -t fitzen/social-service .
docker build -f backend/services/nutrition-service/Dockerfile -t fitzen/nutrition-service .
docker build -f backend/services/media-service/Dockerfile -t fitzen/media-service .
```

Each image defaults to the API process (`node --enable-source-maps
dist/main.js`). API start commands and listening ports are:

| Container | Start command | Default port | Health check |
| --- | --- | ---: | --- |
| Gateway | `node --enable-source-maps dist/main.js` | 8080 | `/health/live` |
| Auth | `node --enable-source-maps dist/main.js` | 4001 | `/health/ready` |
| Profile | `node --enable-source-maps dist/main.js` | 4002 | `/health/ready` |
| AI orchestrator | `node --enable-source-maps dist/main.js` | 4003 | `/health/ready` |
| Social | `node --enable-source-maps dist/main.js` | 4004 | `/health/ready` |
| Nutrition | `node --enable-source-maps dist/main.js` | 4005 | `/health/ready` |
| Media | `node --enable-source-maps dist/main.js` | 4006 | `/health/ready` |

Configure a separate service instance for each image. Set its platform port
variable (`GATEWAY_PORT`, `AUTH_PORT`, `PROFILE_PORT`, `AI_PORT`, `SOCIAL_PORT`,
or `NUTRITION_PORT`) to the injected listen port when applicable. Set its bind
host (`GATEWAY_HOST`, `AUTH_HOST`, `PROFILE_HOST`, `AI_HOST`, `SOCIAL_HOST`,
`NUTRITION_HOST`, or `MEDIA_HOST`) to `0.0.0.0` inside the container so the platform can reach
the process. Use the image health check or the listed HTTP path for API
platform health probes. Only the gateway should normally receive public
ingress; keep internal service ingress private and point gateway URLs at the
platform's private service addresses.

`backend/.env.example` is the authoritative list of runtime variables. In
production, set `NODE_ENV=production`, disable development routes/mailbox, and
provide managed MongoDB database URLs per service and a Redis TCP URL compatible
with BullMQ. Redis must support TLS when outside a trusted private network.
Configure gateway `AUTH_SERVICE_URL`, `PROFILE_SERVICE_URL`,
`SOCIAL_SERVICE_URL`, `NUTRITION_SERVICE_URL`, and `MEDIA_SERVICE_URL` with reachable private URLs.
Configure `AI_ORCHESTRATOR_URL` for profile-to-AI calls, and Redis/Mongo URLs for
each service that uses them. Generate unique production JWT, internal-auth,
OTP, AI-context, and profile-encryption secrets; grant each service only the
secrets it needs. Keep the AI provider disabled or mocked unless deliberately
configured; any provider key belongs only in the AI service environment.
For production logging set `LOG_SHIPPING=cloudwatch`, `AWS_REGION` and
`AWS_CLOUDWATCH_LOG_GROUP` on every backend process. Render has no native
CloudWatch drain, so the in-process shipper is the forwarding path. See
`docs/operations/aws-logging-and-archival.md`.

At minimum, scope settings this way (the service config schemas and
`backend/.env.example` remain authoritative):

| Service | Service-specific settings and secrets |
| --- | --- |
| Gateway | `GATEWAY_HOST/PORT`, four service URLs, `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`, `JWT_PUBLIC_KEY`, `INTERNAL_AUTH_SECRET`, production `CORS_ORIGINS` |
| Auth API/worker | `AUTH_HOST/PORT` or `AUTH_WORKER_HEALTH_PORT`, `AUTH_MONGO_URI/DB`, Upstash REST credentials, JWT private/public keys, `INTERNAL_AUTH_SECRET`, `OTP_HASH_SECRET`, SMTP settings |
| Profile | `PROFILE_HOST/PORT`, `PROFILE_MONGO_URI/DB`, `INTERNAL_AUTH_SECRET`, `PROFILE_FIELD_ENCRYPTION_KEY`; `AI_CONTEXT_SECRET` and Upstash when plan enqueue is enabled |
| AI API/worker | `AI_HOST/PORT` or `AI_WORKER_HEALTH_PORT`, `AI_MONGO_URI/DB`, Upstash REST credentials, `INTERNAL_AUTH_SECRET`, `AI_CONTEXT_SECRET`, `PROFILE_SERVICE_URL`; optional provider keys only when enabling that provider |
| Social | `SOCIAL_HOST/PORT`, `SOCIAL_MONGO_URI/DB`, `INTERNAL_AUTH_SECRET` |
| Nutrition | `NUTRITION_HOST/PORT`, `NUTRITION_MONGO_URI/DB`, `INTERNAL_AUTH_SECRET` |
| Media | `MEDIA_HOST/PORT`, `MEDIA_MONGO_URI/DB`, `INTERNAL_AUTH_SECRET`, `MEDIA_ACCESS_SECRET`, Cloudinary credentials |
| All backend processes | `LOG_SHIPPING`, `AWS_REGION`, `AWS_CLOUDWATCH_LOG_GROUP`, `AWS_LOG_LEVEL`. AWS keys only if no IAM role exists; never in Expo |

Use the same JWT key pair on auth and gateway, the same internal-auth secret
on gateway and the internal APIs it calls, and the same AI-context secret on
profile and AI. The AI-context secret must be distinct from the internal-auth
secret. Set browser CORS origins to the deployed frontend domain; mobile app
requests do not send a browser Origin header.

The auth and AI services also run BullMQ workers from their same images. For
independent worker scaling, create additional private instances with these
commands (worker health ports are configurable):

```text
node --enable-source-maps dist/worker.js
```

Set `HEALTHCHECK_PORT` to the worker readiness port if the platform requires a
HTTP health probe (`AUTH_WORKER_HEALTH_PORT` or `AI_WORKER_HEALTH_PORT`) and
set `AUTH_HOST` or `AI_HOST` to `0.0.0.0`. The images' built-in Docker health
checks target the API role; configure a worker-specific platform probe (or
override the image health check) for worker instances. The worker processes use
the same service-specific database, Redis, and secret settings as their
corresponding API service.

No image registry push, provider account, deployment credential, or production
secret is configured by this repository. Local development continues to use
the root `docker-compose.yml`; `docker compose up --build` starts the APIs,
gateway, media-service and workers together. MongoDB and Redis come from
`backend/.env`. See `docs/operations/media-storage.md` for Cloudinary setup.
