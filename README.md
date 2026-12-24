# FitZen AI

FitZen AI is a mobile-first Expo application backed by an API gateway and independently deployable Node.js services. Shared request and response schemas live in `packages/contracts/`.

Current phase status is in [docs/PHASES.md](docs/PHASES.md).

## Project layout

```text
app/                    Expo application and frontend tests
  src/app/              Expo Router routes
  src/                  Frontend features and shared UI code
backend/                Gateway, API services, workers and backend tests
packages/contracts/     Zod contracts shared by app and backend
infrastructure/         Docker, monitoring and deployment configuration
docs/                   Architecture, operations and reports
```

## Install dependencies

Run the frontend and backend installs independently from the repository root:

```powershell
npm install --prefix app
npm run setup --prefix backend
```

`backend/.env.example` documents backend settings. Generate local development keys with `npm run keys:generate --prefix backend`; this creates the gitignored `backend/.env` file.

## Run the app

```powershell
npm run start --prefix app
npm run start:go --prefix app
npm run android --prefix app
npm run ios --prefix app
npm run web --prefix app
```

The app uses `EXPO_PUBLIC_API_URL` when set. Otherwise it targets the development machine's LAN IP on port 8080.

## Run backend services

Start the full local stack in one terminal (requires local MongoDB and Redis tooling), or use Docker Compose:

```powershell
npm run dev:all --prefix backend
docker compose up --build
```

To start individual processes, run these from the repository root:

```powershell
npm run dev:gateway --prefix backend
npm run dev:auth --prefix backend
npm run dev:auth-worker --prefix backend
npm run dev:profile --prefix backend
npm run dev:ai --prefix backend
npm run dev:ai-worker --prefix backend
npm run dev:social --prefix backend
npm run dev:nutrition --prefix backend
```

Docker Compose publishes only the gateway at `http://localhost:8080`. It starts MongoDB, Redis, the gateway, all API services and both workers.

## Checks and builds

```powershell
npm run lint --prefix app
npx tsc --noEmit --project app/tsconfig.json
npm run test:app --prefix app
npm test --prefix backend
npm run typecheck --prefix backend
```

Expo development builds and EAS builds run from `app/`:

```powershell
Set-Location app
npx expo start --dev-client
npx expo run:android
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android
```

## Deployment preparation

See [deployment guide](docs/operations/deployment.md) for Vercel setup, public
frontend API configuration, per-service Docker build/start details, health
checks, and backend runtime environment requirements. CI validates frontend
and backend independently; it builds backend images but does not publish or
deploy them.
