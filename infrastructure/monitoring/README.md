# FitZen AI backend — monitoring

## What exists today (implemented and tested)

**Health endpoints** on every process:

| Endpoint | Meaning |
| --- | --- |
| `GET /health/live` | Process is running (use for liveness / restart decisions). |
| `GET /health/ready` | Dependencies respond: Mongo `ping`, Redis `PING`, upstream readiness (gateway), worker running (auth worker). Returns `503` while shutting down or when any check fails (use for readiness / load-balancer routing). |

Each check has a 2 s timeout so a hung dependency cannot hang the probe.

**Structured logs** (pino, JSON, one line per event):

- Every request logs `requestId`, `correlationId`, method, path (no query string), status and duration. Bodies are never logged.
- The gateway generates `x-request-id` (client-supplied ids are ignored) and forwards it to services, so one id follows a request through gateway → service → logs. The id is returned to the app in the `x-request-id` response header and in error bodies (`error.requestId`).
- Redaction is enforced in the logger for passwords, codes/OTPs, tokens, authorization/cookie headers, emails and health fields. Tests assert that passwords, tokens, codes, emails and health conditions never appear in log output.
- Mongo/Redis connection events (connected, disconnected, reconnecting, errors) are logged with host only, never credentials.

**Queue visibility (BullMQ `auth-jobs`)**:

- Worker logs `job completed`, `job failed, will retry` (warn) and `job failed permanently` (error) with job id, name and attempt counts. Payloads contain only a user id and time bucket.
- `npm run queue:inspect --prefix backend` prints counts (waiting/active/delayed/completed/failed) and the last 10 completed and failed jobs.
- Retention: completed jobs 24 h (max 1000), failed jobs 7 days (max 5000).

## Suggested alerts (planned, not configured)

| Signal | Source | Threshold idea |
| --- | --- | --- |
| Readiness failing | `/health/ready` probes | any process not ready > 2 min |
| 5xx rate | gateway request logs (`status >= 500`) | > 2% over 5 min |
| `UPSTREAM_TIMEOUT` / `UPSTREAM_UNAVAILABLE` | gateway logs | > 10 / min |
| `job failed permanently` | worker logs | any |
| failed queue size | `queue:inspect` / BullMQ metrics | growing for 15 min |
| `refresh token reuse detected` | auth-service logs (warn) | spike = possible token theft |
| `upstream rejected internal credentials` | gateway logs (error) | any (secret mismatch between services) |
| `revocation check unavailable` | gateway logs | any (Redis outage → authenticated routes return 503) |

## Planned

- Ship logs to a central store (e.g. Grafana Loki, Datadog, or CloudWatch).
- Metrics endpoint (Prometheus format) for request latency histograms and BullMQ queue gauges.
- Uptime checks against the public gateway `/health/ready`.
