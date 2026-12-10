# 02 — System Architecture

## 1. Recommendation

**A modular monolith API plus a separate background worker**, both built from the
same TypeScript codebase in `backend/` (Proposed). The AI orchestrator and the food
vision workflow are **modules** inside that codebase, not separate services.

Why:

- One team, one repo, 10k users: microservices would add network hops, deployment
  pipelines and distributed failures without a scaling need.
- Module boundaries (doc 03) are enforced in code so any module can be extracted
  later when it has its own scaling or ownership need.
- Long-running or bursty work (food photo recognition, notifications, target
  recalculation) runs in the worker process so the API stays fast.

## 2. Context diagram

```mermaid
flowchart LR
  user[MobileUser] --> app[FitZenExpoApp]
  trainer[Trainer] --> app
  app --> api[FitZenApi]
  api --> llm[LlmProvider]
  api --> vision[VisionModelProvider]
  api --> email[EmailProvider]
  api --> push[ExpoPushService]
  api --> storage[ObjectStorage]
  admin[AdminUser] --> adminUi[AdminConsole]
  adminUi --> api
```

## 3. Container diagram

```mermaid
flowchart TB
  subgraph client [Client]
    app[ExpoApp]
  end
  subgraph edge [Edge]
    cdn[CDN]
    lb[LoadBalancerTls]
  end
  subgraph compute [Compute]
    api1[ApiInstance1]
    api2[ApiInstance2]
    worker[WorkerInstance]
  end
  subgraph data [Data]
    mongo[(MongoDBReplicaSet)]
    redis[(Redis)]
    bucket[(ObjectStorage)]
  end
  subgraph external [External]
    llm[LlmProviderAdapter]
    visionApi[VisionProvider]
    mail[Email]
    pushSvc[ExpoPush]
  end
  app --> lb
  app --> cdn
  cdn --> bucket
  lb --> api1
  lb --> api2
  api1 --> mongo
  api2 --> mongo
  api1 --> redis
  api2 --> redis
  worker --> mongo
  worker --> redis
  worker --> bucket
  api1 --> llm
  worker --> visionApi
  worker --> mail
  worker --> pushSvc
```

| Container | Technology (Proposed) | Status |
| --- | --- | --- |
| Expo app | Expo SDK 58, Expo Router, NativeWind | Implemented (UI, seed data) |
| API | Node.js LTS, Express, TypeScript, Zod, Mongoose | Proposed |
| Worker | Same codebase, BullMQ consumers | Proposed |
| Shared contracts | `packages/contracts` (Zod schemas + TS types) | Proposed |
| Database | MongoDB 7 replica set (Atlas or self-hosted) | Proposed |
| Cache / queues / rate limits | Redis 7 | Proposed |
| Object storage | S3-compatible bucket + CDN | Proposed |
| LLM / vision | Provider-neutral adapter (doc 04 §7) | Proposed |

## 4. Repository layout (Proposed, created in Phase 1)

```text
FitZen_AI/
  app/                    Expo Router routes (Implemented)
  src/                    App features, components, hooks (Implemented)
  packages/contracts/     Zod schemas + TS types shared by app and backend
  backend/
    src/
      modules/<module>/   routes, service, repository, schemas, events
      platform/           http, db, cache, queue, logger, config, auth
      worker.ts           BullMQ entry point
      server.ts           HTTP entry point
  docs/architecture/      These documents
```

## 5. Request lifecycle (non-AI)

```mermaid
sequenceDiagram
  participant App
  participant Api
  participant Redis
  participant Mongo
  App->>Api: HTTPS request with access token
  Api->>Api: Verify JWT, rate limit, validate with Zod
  Api->>Redis: Cache lookup (optional)
  Api->>Mongo: Read or write in a transaction
  Api->>Mongo: Insert outbox event (same transaction)
  Api-->>App: JSON response
```

## 6. Frontend integration (Proposed)

- `src/lib/api/` — typed fetch client generated from / typed by `packages/contracts`.
- Auth tokens stored in `expo-secure-store` (requires a dev-client rebuild; doc 13).
- Server state cached with a query library (decision deferred to Phase 2, ADR-008).
- Existing seed files (`homeFeed.ts`, `mealsTimelineSeed`, `statsFeed`, etc.) are
  replaced screen by screen in Phases 3–8 (doc 14).
