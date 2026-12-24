# 11 — Observability and SLOs

Status: **Proposed**. No SLO has been measured yet.

## 1. Telemetry

| Signal | Tooling (Proposed) | Content |
| --- | --- | --- |
| Logs | **Implemented.** `pino` JSON on stdout; in production also shipped to CloudWatch Logs (`/fitzen/production`, one stream per process) by a bounded, batched in-process shipper. Render uses that shipper because it has no native CloudWatch drain. Optional S3 archival is for logs only, not media. See [operations/aws-logging-and-archival.md](../operations/aws-logging-and-archival.md) | `timestamp`, `level`, `service`, `environment`, `message`, `event`, `operation`, `requestId`, `correlationId`, `traceId`, `spanId`, `durationMs`, `statusCode`, `errorCode`; key- and pattern-based redaction in `shared/src/logger.ts` |
| Metrics | OpenTelemetry metrics (Proposed) | RED metrics per route, queue depth, job latency, Mongo/Redis latency. Until then, CloudWatch metric filters on `event` / `status` fields |
| Traces | **Partly implemented.** W3C `traceparent` minted at the gateway (client values ignored) and forwarded service → service and into queue jobs; ids are OpenTelemetry-compatible. The OTel SDK and exporter are not installed yet | API → service → LLM/tool events share one `traceId` |
| AI events | **Implemented.** `agent.initialized/started/completed/failed/timeout`, `agent.handoff.started/completed/failed`, `llm.request.started/completed/failed/timeout`, `llm.retry`, `llm.rate_limit`, `tool.execution.started/completed/failed` | ids, provider, model, tokens, duration, retry count, error category. Never prompts, inputs, outputs or tool arguments |
| App errors | Sentry (or equivalent) for Expo | crash-free sessions, JS errors, release health |
| AI analytics | Custom metrics + `ai_messages` fields | tokens in/out, cost estimate, latency, agent, intent, tool errors, schema failures, refusal rate |

## 2. Service level objectives

| SLI | SLO (30-day window) | Error budget |
| --- | --- | --- |
| API availability (non-5xx / all, excluding AI routes) | 99.5% | ~3.6 h / month |
| API latency, non-AI reads | p95 < 300 ms, p99 < 800 ms | |
| API latency, writes | p95 < 500 ms | |
| AI chat time to first token | p95 < 3 s | |
| AI chat success (valid reply or graceful fallback) | 99% | |
| Food scan completion | 95% within 15 s, 99% within 60 s | |
| Event processing lag | p95 < 10 s | |
| Push notification delivery to provider | 99% within 1 min | |
| App crash-free sessions | ≥ 99.5% | |

Error budget policy: if more than 50% of the monthly budget is used, feature work
pauses for reliability work on the affected module.

## 3. Alerts

| Alert | Condition | Severity |
| --- | --- | --- |
| API error rate | 5xx > 2% for 5 min | page |
| API latency | p95 > 800 ms for 10 min | page |
| Queue backlog | any queue wait > 2 min for 10 min | page |
| DLQ | any job in a dead-letter queue | ticket |
| AI provider errors | error rate > 10% for 5 min | page (fallback should engage) |
| AI cost | daily spend > 120% of budget | ticket |
| Mongo | replication lag > 10 s or disk > 80% | page |
| Auth anomalies | refresh token reuse spikes, OTP brute force | ticket |

## 4. Dashboards

1. API overview (RED per module).
2. Queues and outbox (pending events, lag, DLQ).
3. AI (requests per agent, tokens, cost, schema failures, proposals accepted vs
   declined).
4. Business (DAU, onboarding completion funnel per step, meals logged).
