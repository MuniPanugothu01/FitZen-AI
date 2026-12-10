# 11 — Observability and SLOs

Status: **Proposed**. No SLO has been measured yet.

## 1. Telemetry

| Signal | Tooling (Proposed) | Content |
| --- | --- | --- |
| Logs | `pino` JSON → collector | requestId, userId (hashed), route, status, latency; redaction list (doc 10 §8) |
| Metrics | OpenTelemetry metrics | RED metrics per route, queue depth, job latency, Mongo/Redis latency |
| Traces | OpenTelemetry traces | API → Mongo/Redis → LLM spans; worker jobs linked by eventId |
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
