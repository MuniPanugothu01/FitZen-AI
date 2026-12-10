# 09 — Infrastructure and Scaling

Status: **Proposed**. Nothing is deployed. Cost figures are rough planning
estimates, not quotes.

## 1. Capacity assumptions (design target: 10,000 registered users)

| Assumption | Value | Basis |
| --- | --- | --- |
| Registered users | 10,000 | Target |
| Daily active users (DAU) | 3,000 (30%) | Typical fitness app retention |
| Peak concurrent users | 600 (20% of DAU, morning/evening) | |
| API requests per active user per day | 120 | Dashboard, meals, workouts, notifications |
| Average request rate | 3,000 × 120 / 86,400 ≈ **4 req/s** | |
| Peak request rate (×15) | **≈ 60 req/s** | Design for 100 req/s headroom |
| AI chat messages per day | 3,000 × 30% × 6 ≈ **5,400** | 30% of DAU chat, 6 messages each |
| AI tokens per day | 5,400 × ~3,000 tokens ≈ **16 M** | Prompt + tools + output |
| Food scans per day | 3,000 × 20% × 2 ≈ **1,200** | |
| Image storage per year | 1,200 × 365 × 300 KB ≈ **130 GB** (scans, 90-day retention reduces to ~35 GB) + progress photos | |
| Database hot data, year 1 | < 15 GB | doc 06 §3 |

## 2. Deployment for 10k users

```mermaid
flowchart TB
  app[ExpoApp] --> dns[DNS]
  dns --> lb[ManagedLoadBalancerTls]
  app --> cdn[CDN]
  cdn --> bucket[(ObjectStorage)]
  lb --> api1[ApiContainer1]
  lb --> api2[ApiContainer2]
  api1 --> mongo[(MongoDBReplicaSet3Nodes)]
  api2 --> mongo
  api1 --> redis[(RedisManaged)]
  api2 --> redis
  worker1[WorkerContainer] --> redis
  worker1 --> mongo
  worker1 --> bucket
  api1 --> llm[LlmProvider]
  worker1 --> vision[VisionProvider]
  otel[OtelCollector] --> obs[ObservabilityBackend]
  api1 --> otel
  worker1 --> otel
```

| Component | Size for 10k users | Scaling trigger |
| --- | --- | --- |
| API containers | 2 × (1 vCPU, 1 GB), Node cluster off, 1 process each | CPU > 60% for 5 min or p95 > 300 ms, scale to 6 |
| Worker containers | 1 × (1 vCPU, 1 GB) | Queue depth > 500 or job wait > 30 s |
| MongoDB | 3-node replica set, 2 vCPU / 4 GB / 40 GB (M20–M30 class) | Working set > 70% RAM |
| Redis | 1 GB managed, persistence on | Memory > 70% |
| Object storage + CDN | Pay per use | — |
| Hosting options | Render / Railway / Fly.io / AWS ECS Fargate / GCP Cloud Run | Decided in Phase 9 (ADR-010) |

Expected cost range at 10k users (excluding AI): roughly USD 150–400 per month.
AI cost depends on the chosen models; the per-user daily token budget (doc 04 §7)
puts a hard ceiling on it.

## 3. Redis usage

| Use | Key pattern | TTL |
| --- | --- | --- |
| Rate limiting (sliding window) | `rl:{route}:{userId}` | 1 min |
| Idempotency keys | `idem:{userId}:{key}` | 24 h |
| AI token budget | `ai:budget:{userId}:{date}` | 48 h |
| Response cache (trainers, foods search) | `cache:{route}:{hash}` | 5–60 min |
| BullMQ queues | `bull:*` | managed |

## 4. Scaling path beyond 10k

1. 10k to 50k users: more API containers (stateless), 2–3 workers, MongoDB M40,
   read preference `secondaryPreferred` for stats and trainers.
2. 50k to 200k users: extract `food-vision` worker and `ai-orchestrator` into
   separate deployments (doc 03 §4), add a search engine (Atlas Search) for foods.
3. Beyond: shard `meal_logs`, `ai_messages`, `workout_sessions` by `userId`.

## 5. Performance budgets

- API payloads under 50 KB; images served through the CDN with resizing.
- Mongo queries must use an index (`notablescan` on in staging).
- No synchronous calls to the vision provider in the request path.
