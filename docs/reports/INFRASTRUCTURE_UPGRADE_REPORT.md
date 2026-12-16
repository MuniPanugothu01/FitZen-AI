# Infrastructure upgrade: media, logging, archival, AI observability

Date: 2026-12-11. Scope: Cloudinary media, CloudWatch structured logging, S3 archival readiness, AI agent/LLM/tool events, security hardening.

**Summary.**
- **Logging:** structured logging, request/trace correlation and AI observability are implemented, tested and running locally. A live CloudWatch write succeeded.
- **Media:** Cloudinary storage is implemented and fully tested against a strict fake, but the **live upload was refused by Cloudinary because the API key lacks the `create` permission**. Local development therefore stays on MongoDB media storage until the key is fixed.
- **Archival:** the S3 pipeline is prepared as a template plus documented steps. It is not deployed.

## A. Architecture

**Logging and tracing.**
- Every service logs JSON through one pino factory (`createServiceLogger`).
- The output always goes to stdout. With `LOG_SHIPPING=cloudwatch` **and** `NODE_ENV=production`, the same redacted lines are also queued for CloudWatch (`/fitzen/production`, one stream per process).
- A bounded in-process shipper sends them in batches, using full-jitter backoff on throttling and errors. It stops itself if the log group is missing or access is denied, and drops (counting the losses) rather than growing memory.
- Request context lives in AsyncLocalStorage: `requestId`, `correlationId`, `traceId`, `spanId`, `userId`, `jobId`. The gateway mints its own W3C `traceparent` and ignores client-supplied ids. Services forward the trace to each other and into BullMQ jobs.
- The ids are OpenTelemetry-compatible. The OTel SDK was **not** added, because there is no collector or exporter target yet and it is a heavy dependency. Adding it later reuses the same ids.

**Media.**
- Uploads still use the existing routes and contracts:
  - `PUT /v1/profile/avatar`;
  - `POST /v1/social/posts` with a photo.
- The owning service validates the file by its bytes, then:
  - checks the size limit and the per-user daily quota;
  - writes a `pending` record to `media_assets`;
  - uploads to Cloudinary as an **`authenticated`** asset, with a server-generated public id `<root>/<folder>/<uuid>` and pre-generated (eager) resized JPEG versions;
  - marks the record `active`.
- Reads (`GET /v1/profile/avatar`, `GET /v1/social/posts/:id/photo`) keep every existing access check (own photo only; author and followers only). The service then fetches the derived version through a **signed** URL and relays the bytes, so no Cloudinary URL ever reaches the app.
- Failures move assets to `delete_pending`, and a sweep (every 10 minutes) deletes them. This covers:
  - a failed or timed-out upload;
  - a database failure after the upload (a compensating delete);
  - replaced photos;
  - deleted posts.
- Photos stored in MongoDB before this change are still served.
- Folders: `users/profiles`, `posts/images`, `workouts/images`, `workouts/videos`, `temporary`, under `fitzen` (production) or `fitzen-dev` (local).

**AI observability.**

| Where | Events |
| --- | --- |
| `runAgent` | started, completed, failed, timeout |
| Plan workflow | nutrition → workout handoff events |
| Groq adapter | `llm.request.*`, `llm.retry`, `llm.rate_limit` |
| Profile context call and image providers | `tool.execution.*` |
| Startup | `agent.initialized` |

- Events carry ids, provider, model, token counts, durations, retry count and error category only.
- Agent messaging, cancellation and chat sessions do not exist in the codebase, so no events were invented for them.

## B. Files changed (this upgrade)

**New**
- `backend/shared/src/observability/context.ts`, `cloudwatch.ts` and `serviceLogger.ts`: the trace context, the CloudWatch shipper, and the service logger with its env schema.
- `backend/shared/src/media/cloudinary.ts`, `policy.ts`, `manager.ts` and `index.ts`: the REST client, the folder/type/size/quota policy, the `media_assets` model and manager, and the env schema with its factory.
- `backend/services/ai-orchestrator/src/telemetry.ts`: the agent, handoff and tool event helpers.
- `backend/scripts/verify-cloud.ts`: live verification, run as `npm run verify:cloud`.
- `backend/test-support/fakeCloudinary.ts`: an in-memory Cloudinary that checks Basic auth and signatures.
- Tests:
  - `shared/test/observability.test.ts`;
  - `shared/test/media.test.ts`;
  - `profile-service/test/avatarMedia.test.ts`;
  - `social-service/test/socialMedia.test.ts`;
  - `ai-orchestrator/test/telemetry.test.ts`.
- `docs/operations/aws-logging-and-archival.md` and `infrastructure/aws/log-archival.yaml` (not deployed).

**Modified**
- **Shared library:**
  - `logger.ts`: standard fields and context mixin; redaction by key path, by key name in any case or spelling, and by value pattern; log-injection protection.
  - `http.ts`: trace context, request events, and `security.*` events for 401/403/429.
  - `shutdown.ts`: log flush on shutdown.
  - `queue/index.ts`: job context and job events.
  - `images.ts`: detection of webp, mp4 and mov from file bytes.
  - `index.ts`.
- **Gateway:** `proxy.ts` (forwards the trace, relays webp, upstream events), `routeTable.ts` (`DELETE /v1/profile/avatar`), `main.ts`.
- **Profile service:** `profileService.ts` (Cloudinary avatar, legacy fallback, `removeAvatar`), `routes.ts`, `app.ts`, `main.ts`, `test/harness.ts`.
- **Social service:** `socialService.ts` (Cloudinary post photos, legacy fallback), `app.ts`, `main.ts`, `test/harness.ts`.
- **AI orchestrator:**
  - instrumentation in `agents/runAgent.ts`, `planWorkflow.ts`, `providers/groq.ts`, `contextClient.ts` and `images/index.ts`;
  - `main.ts` and `worker.ts` use the new logger.
- **Auth service:** `authService.ts` (auth events with ids only), `main.ts`, `worker.ts`.
- **Nutrition service:** `main.ts` uses the new logger.
- `gateway/test/gateway.test.ts`: a spoofed `traceparent` test.
- `backend/package.json`: the `verify:cloud` script; `@aws-sdk/client-s3` as a dev dependency.
- `backend/.env.example`; local `backend/.env` (non-secret settings appended).
- `docs/architecture/07-api-contracts.md` and `11-observability-and-slos.md`.

No API contract was changed. One route was added (`DELETE /v1/profile/avatar`). One collection was added (`media_assets`), and the existing collections are untouched. There were no migrations.

## C. Dependencies

| Package | Where | Why |
| --- | --- | --- |
| `@aws-sdk/client-cloudwatch-logs` ^3.1189.0 | `@fitzen/backend-shared` | PutLogEvents / CreateLogStream (AWS SDK v3, default credential chain) |
| `@aws-sdk/client-s3` ^3.1189.0 | backend root, dev only | read-only bucket checks in `verify:cloud` |

There is no Cloudinary SDK: the client is about 150 lines over `fetch`, which keeps the secret inside one module. No OpenTelemetry SDK was added. `npm audit` reported 0 vulnerabilities.

## D. Environment

| Variable | Local | Production | Secret? |
| --- | --- | --- | --- |
| `LOG_SHIPPING` | `stdout` | `cloudwatch` | no |
| `AWS_REGION` | `ap-south-1` | `ap-south-1` | no |
| `AWS_CLOUDWATCH_LOG_GROUP` | `/fitzen/production` | same | no |
| `AWS_LOG_LEVEL` | `info` | `info` | no |
| `CLOUDWATCH_FLUSH_INTERVAL_MS` / `CLOUDWATCH_MAX_QUEUE_EVENTS` | defaults 2000 / 10000 | same | no |
| `AWS_S3_BUCKET` | `fitzen-user-logs-storage-2026` (verify script only) | same | no |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | verify script only | **unset** (IAM role) | yes |
| `MEDIA_STORAGE` | `mongo` until the Cloudinary key is fixed, then `cloudinary` | `cloudinary` (enforced) | no |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | set | from a secret store | key and secret: yes |
| `CLOUDINARY_ROOT_FOLDER` | `fitzen-dev` | `fitzen` | no |
| `CLOUDINARY_TIMEOUT_MS` | 20000 | 20000 | no |

- Every variable is backend-only; none is `EXPO_PUBLIC_*`.
- Config errors name variables, never values.
- Docker Compose already loads `backend/.env` and forces `NODE_ENV=development`, so containers log to stdout.

## E. AWS setup

Verified live on 2026-12-11:
- CloudWatch: a CreateLogStream plus PutLogEvents through the production shipper delivered 3 events, 0 dropped, to `/fitzen/production` → `verification/2026-12-11`.
- S3: HeadBucket on `fitzen-user-logs-storage-2026` succeeded.

Manual steps, all detailed in `docs/operations/aws-logging-and-archival.md`:
1. Create an **IAM role** for the runtime with only `logs:CreateLogStream` and `logs:PutLogEvents` on `/fitzen/production`. Use the `FitzEn-user-logs` user for local verification only, rotate its keys, and deactivate them when idle.
2. Optionally add read-only S3/Logs describe permissions to `FitZen-Logs-S3-CloudWatch-Policy`, so the verify script can report bucket settings. It currently gets `AccessDenied`.
3. Bucket hardening:
   - block all public access;
   - SSE-S3 or SSE-KMS encryption;
   - versioning;
   - a TLS-only bucket policy;
   - a tiering lifecycle with **no expiration**.
4. Deploy `infrastructure/aws/log-archival.yaml`: Firehose with GZIP output and date prefixes, plus the subscription filter. It creates no buckets or log groups.
5. Decide the retention: the log group currently never expires, and there is no S3 expiration. Both need your approval.

## F. Cloudinary setup

Verified live:
- The credentials are valid (an Admin API `ping` succeeded).
- A cleanup call ran.

**Blocked:** the upload returned `403 Request forbidden due to missing permissions (actions=["create"])`. Nothing was created; the verify script's cleanup confirmed the test id does not exist.

Manual steps:
1. In Cloudinary Console → Settings → API Keys (or the key's role/permissions), give the key the permissions to **create** and **delete** assets. Alternatively, create a dedicated backend key with those rights and put it in `backend/.env` and the production secret store.
2. Re-run `npm run verify:cloud`. It must show PASS for:
   - `upload_authenticated`;
   - `signature_matches_provider` (our signed URL is byte-identical to Cloudinary's);
   - `unsigned_access_blocked`;
   - `signed_delivery`;
   - `cleanup`.
3. Then set `MEDIA_STORAGE=cloudinary` locally.
4. Recommended console settings:
   - enable **Strict transformations**, since only the eager versions are used;
   - restrict unsigned uploads (no upload presets are needed or used);
   - optionally enable the backup feature.

## G. Test results

| Suite | Result |
| --- | --- |
| Backend, all workspaces + e2e + contracts | **385 passed, 0 failed** (332 before, 53 new) |
| Backend typecheck (all workspaces) | pass |
| App `npx tsc --noEmit` | pass |
| App `npx expo lint` | the same 13 earlier Reanimated `react-hooks/immutability` errors in untouched screens; no new problems |
| `npm run verify:cloud` (live) | CloudWatch write PASS, S3 HeadBucket PASS, Cloudinary ping PASS, Cloudinary upload **FAIL (key permission)**, S3 settings reads denied (IAM) |
| `npm run smoke:frontend` (live stack) | all infra, auth, social, nutrition and isolation checks pass. Live-Groq checks intermittently fail when the existing diet/safety rules reject model output (seen as `agent.output_rejected` → `rules:["diet"]` in the new telemetry); they pass on other runs. Not caused by this change |

The new tests cover:
- redaction by key, any key spelling and value pattern, and log injection;
- context isolation across concurrent requests, and trace forwarding without identity;
- the shipper: ordering, an existing stream, throttling backoff, the attempt cap, disabling on a missing group or denied access, the queue-overflow bound, the batch size limit, monotonic timestamps, and the shutdown timeout;
- Cloudinary signing and unsafe id/transformation rejection;
- byte sniffing: SVG, HTML, executables and archives are rejected;
- upload success, invalid type, oversize, unauthenticated, provider 5xx, timeout and network failures, provider rate limit, a database failure with compensating delete, the quota, IDOR on read/replace/delete, legacy fallback, and log hygiene;
- post photo visibility, delete ownership, and upload failure rolling back the post;
- agent lifecycle, handoff, timeout and failure, safety rejection, LLM retry, rate limit and timeout, tool failure with correlation, and prompts never logged;
- the gateway replacing a spoofed `traceparent`.

Two real bugs were found by these tests and fixed:
- Upper-case secret keys such as `AWS_SECRET_ACCESS_KEY` slipped past redaction.
- In-flight events were lost silently on a hung shutdown; they are now reported.

## H. Deployment and rollback

**Deploy**
1. Fix the Cloudinary key permissions, and complete the AWS steps 1–3 in section E.
2. Set the production env from section D. In production, credentials come from the IAM role.
3. Deploy the services. On start, each logs `logging.cloudwatch_enabled` and `media.storage`.
4. Run `npm run verify:cloud` from a trusted machine, then deploy the archival stack.
5. Watch for `logging.events_dropped`, `logging.cloudwatch_disabled`, `media.upload.failed` and `media.delete_failed`.

**Rollback**
- **Logging:** set `LOG_SHIPPING=stdout` and restart. Nothing is lost, because stdout always has the full log.
- **Media:** set `MEDIA_STORAGE=mongo`, local or staging only. New uploads go to MongoDB again. Photos already in Cloudinary stop being served until it is switched back; their records are kept.
- **Archival:** `aws cloudformation delete-stack --stack-name fitzen-log-archival`. The bucket and its objects stay.
- **Code:** all changes are additive. `media_assets` can stay in place; it is never read when `MEDIA_STORAGE=mongo`.

## I. Security assessment

| Area | Status |
| --- | --- |
| Secrets in code or frontend | none; all provider credentials are backend-only and checked by length only during this work |
| Log redaction | key paths, key names in any case or spelling, value patterns (JWT, Bearer, AKIA/ASIA, `gsk_`, `tvly-`, DB URI credentials, emails), control-character stripping; tested |
| AI privacy | prompts, inputs, outputs and tool arguments are never logged; only rule names and field paths on failures |
| Client-controlled ids | the gateway ignores client request/correlation/trace ids; storage ids are server-generated; every media query includes the authenticated owner |
| Upload validation | type from bytes (not name or header); declared type must match; per-route size limit; per-user daily quota; SVG, HTML and scripts rejected |
| Media exposure | `authenticated` delivery type; unsigned URLs fail; signed URLs stay server-side; fetches only go to the fixed Cloudinary host, never to a caller-supplied URL (no SSRF) |
| Error responses | generic messages with an error code; provider bodies and stack traces are never returned or logged |
| AWS credentials | default provider chain; production warns on static keys; no account ids or ARNs in the repo |
| Logging failure | can never crash a request or the process; memory is bounded; no infinite retries |

Residual risks and follow-ups:
- Media is relayed through the services (extra bandwidth, but it keeps follower checks on every fetch). If load grows, move to short-lived signed URLs with an expiring auth token.
- The OTel SDK is not yet installed.
- There is no malware scanning (Cloudinary add-on) for future video uploads.
- Upload rate limits are daily per user. A per-minute burst limit at the gateway is still recommended.

## J. Readiness checklist

| Item | Implemented | Verified (tests) | Verified live | Manual AWS | Manual Cloudinary | Production check |
| --- | --- | --- | --- | --- | --- | --- |
| Structured JSON logging + redaction | yes | yes | yes (local stdout) | n/a | n/a | review a day of logs |
| Request/trace correlation | yes | yes | yes (one id across gateway → AI → profile) | n/a | n/a | n/a |
| CloudWatch shipping (prod only) | yes | yes | yes (3 events delivered) | IAM role | n/a | confirm streams per service |
| S3 archival | template + docs | n/a | HeadBucket only | deploy stack, harden bucket | n/a | objects under `logs/` |
| Retention policy | n/a | n/a | n/a | **needs approval** | n/a | n/a |
| AI agent/LLM/tool events | yes | yes | yes (live Groq calls) | n/a | n/a | dashboards/metric filters |
| Cloudinary avatar + post storage | yes | yes | **blocked: key lacks create** | n/a | grant create/delete | upload, view, replace, delete |
| Orphan cleanup sweep | yes | yes | no | n/a | n/a | watch `media.sweep` |
| `DELETE /v1/profile/avatar` | yes (backend) | yes | no | n/a | n/a | app UI not yet wired |
| Workout images/videos | policy only (no workout service yet) | partial | no | n/a | n/a | build with workout-service |
