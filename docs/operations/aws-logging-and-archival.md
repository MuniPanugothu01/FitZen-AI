# AWS logging, monitoring and S3 log archival

Status: application CloudWatch shipping is **implemented**. This milestone uses CloudWatch for logs and monitoring only. Cloudinary remains the media store. S3 is used only if the optional log-archival stack is deployed later; it is not media storage. The archival pipeline and the monitoring alarms are **not deployed**.

```
service (pino JSON) ──stdout──────────────────────────────▶ container / terminal
        └─ CloudWatchLogShipper (prod only) ─PutLogEvents─▶ /fitzen/production (ap-south-1)
                                                               │ subscription filter
                                                               ▼
                                                     Kinesis Data Firehose
                                                               │ GZIP, date prefix
                                                               ▼
                                          s3://fitzen-user-logs-storage-2026/logs/YYYY/MM/DD/
```

## 1. What the application does

| Setting | Local development | Production |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` |
| `LOG_SHIPPING` | `stdout` (a `cloudwatch` value is ignored outside production) | `cloudwatch` |
| `AWS_REGION` | `ap-south-1` | `ap-south-1` |
| `AWS_CLOUDWATCH_LOG_GROUP` | n/a | `/fitzen/production` |
| `AWS_LOG_LEVEL` | n/a | `info` |
| Credentials | `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` or `AWS_PROFILE` for `npm run verify:cloud` only | IAM role (ECS task role or EC2 instance profile). No keys in env; the service warns `security.static_aws_keys` if it finds them |

- Every process writes to its own stream `<service>/<YYYY-MM-DD>/<host>-<pid>-<random>`. The shipper creates the stream. It **never creates the log group**: if the group is missing or access is denied, shipping turns itself off and stdout keeps every line.
- `write()` only appends to a bounded queue (10,000 events by default), so a request is never slowed by AWS. Batches are sent every 2 s and respect the CloudWatch limits: 1 MB per batch, 10,000 events, a 24 h span, 256 KB per event, and timestamps that never decrease.
- Throttling, 5xx and network errors are retried with full-jitter exponential backoff (5 attempts, at most 10 s apart). After that the batch is dropped and counted. Overflow drops are reported as a `logging.events_dropped` event plus a stderr diagnostic. The shipper's own problems go to stderr only and never include AWS error messages.
- On SIGTERM the shutdown sequence flushes the queue last, waiting at most 5 s.
- Redaction happens before any line leaves the process. It applies to stdout and CloudWatch alike: see `backend/shared/src/logger.ts`, and the tests in `backend/shared/test/observability.test.ts`.

Structured lines include `timestamp`, `service`, `environment`, `level`, `message`, `requestId`, `correlationId`, `operation`, `durationMs`, `statusCode` and `errorCode` when those values exist. Passwords, tokens, API keys, signed URLs, Cloudinary delivery URLs and health details are redacted.

### Render

Render does not offer a first-party CloudWatch log drain. Production on Render therefore uses the in-process shipper (`LOG_SHIPPING=cloudwatch`, `NODE_ENV=production`). Stdout remains the fallback and is what the Render dashboard shows. Inject AWS credentials through Render environment settings only if an IAM role is unavailable. Prefer a platform IAM role or short-lived credentials. Do not put AWS keys in Expo.

Every backend process on Render needs the same logging variables: gateway, auth, auth worker, profile, AI API, AI worker, social, nutrition and media.

### Alternative: let the platform ship stdout

If the services move to ECS (`awslogs` log driver) or EC2 (CloudWatch Agent), set `LOG_SHIPPING=stdout` and let the platform forward stdout to the same log group. The JSON format is identical. Do not run both at once, or every line is stored twice.

## 2. IAM (least privilege, no account ids in the repo)

Replace `<ACCOUNT_ID>` when you create the policies in the console.

**Application role** (ECS task role or EC2 instance profile). Production uses this; there are no long-lived keys.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "WriteFitZenLogStreams",
      "Effect": "Allow",
      "Action": ["logs:CreateLogStream", "logs:PutLogEvents"],
      "Resource": [
        "arn:aws:logs:ap-south-1:<ACCOUNT_ID>:log-group:/fitzen/production",
        "arn:aws:logs:ap-south-1:<ACCOUNT_ID>:log-group:/fitzen/production:log-stream:*"
      ]
    }
  ]
}
```

**`FitzEn-user-logs` IAM user / `FitZen-Logs-S3-CloudWatch-Policy`** is for local verification only. It needs the statement above. These read-only additions are optional, and let `npm run verify:cloud` report the bucket settings instead of `AccessDenied`:

```json
{
  "Sid": "VerifyArchiveBucketSettings",
  "Effect": "Allow",
  "Action": [
    "logs:DescribeLogGroups",
    "s3:GetEncryptionConfiguration",
    "s3:GetBucketPublicAccessBlock",
    "s3:GetBucketVersioning",
    "s3:GetLifecycleConfiguration"
  ],
  "Resource": ["arn:aws:s3:::fitzen-user-logs-storage-2026", "arn:aws:logs:ap-south-1:<ACCOUNT_ID>:log-group:*"]
}
```

The application never writes to S3 directly. Firehose does that with its own role (section 3), so neither the app role nor the IAM user needs `s3:PutObject`. Rotate the IAM user's keys after verification, and deactivate them when they are not needed.

## 3. Archival pipeline (manual; template provided)

`infrastructure/aws/log-archival.yaml` is a CloudFormation template that creates **only** these resources:

- the Firehose role;
- the Firehose delivery stream;
- the CloudWatch Logs → Firehose role;
- the subscription filter.

It references the existing log group and bucket by name, and never creates or deletes them.

```bash
aws cloudformation deploy --region ap-south-1 \
  --stack-name fitzen-log-archival \
  --template-file infrastructure/aws/log-archival.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides LogGroupName=/fitzen/production BucketName=fitzen-user-logs-storage-2026
```

Choices the template makes:

- Firehose decompresses the CloudWatch payload, extracts the log messages, and re-compresses as **GZIP**.
- Objects go to `logs/!{timestamp:yyyy}/!{timestamp:MM}/!{timestamp:dd}/`. Failed records go to `errors/!{firehose:error-output-type}/…`.
- Buffering: 5 MB or 300 s.
- The subscription filter pattern is empty, so every event is archived. To archive only `info` and above, use `{ $.level = "info" || $.level = "warn" || $.level = "error" || $.level = "fatal" }`.

## 4. Bucket hardening (manual; review before running)

These commands change the existing bucket's settings and delete nothing. Run them with an admin profile, not the logs user:

```bash
B=fitzen-user-logs-storage-2026
aws s3api put-public-access-block --bucket $B --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket $B --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'
aws s3api put-bucket-versioning --bucket $B --versioning-configuration Status=Enabled
aws s3api put-bucket-policy --bucket $B --policy '{"Version":"2012-10-17","Statement":[{"Sid":"DenyInsecureTransport","Effect":"Deny","Principal":"*","Action":"s3:*","Resource":["arn:aws:s3:::'$B'","arn:aws:s3:::'$B'/*"],"Condition":{"Bool":{"aws:SecureTransport":"false"}}}]}'
```

Lifecycle: cheaper storage classes over time, and **no expiration**. Nothing is deleted until a retention period is approved:

```bash
aws s3api put-bucket-lifecycle-configuration --bucket $B --lifecycle-configuration '{"Rules":[{"ID":"fitzen-log-tiering","Status":"Enabled","Filter":{"Prefix":"logs/"},"Transitions":[{"Days":30,"StorageClass":"STANDARD_IA"},{"Days":90,"StorageClass":"GLACIER_IR"}],"NoncurrentVersionTransitions":[{"NoncurrentDays":30,"StorageClass":"GLACIER_IR"}],"AbortIncompleteMultipartUpload":{"DaysAfterInitiation":7}}]}'
```

Use SSE-KMS (`aws:kms` with a customer key) instead if compliance requires key control. The Firehose role then also needs `kms:GenerateDataKey` on that key.

**Pending decisions (need approval):**
- the log-group retention (`aws logs put-retention-policy`; it currently never expires);
- an S3 expiration rule.

## 5. Verification

```bash
cd backend && npm run verify:cloud
```

The script writes only to stream `verification/<date>`, plus one Cloudinary test image that it deletes. All S3 checks are read-only. Results from 2026-12-11:

| Check | Result |
| --- | --- |
| PutLogEvents through the production shipper | PASS (3 sent, 0 dropped) |
| Log group describe | AccessDenied: the IAM user lacks `logs:DescribeLogGroups` (optional) |
| S3 HeadBucket | PASS |
| S3 encryption / public access block / versioning / lifecycle | AccessDenied: needs the optional read-only statement in section 2 |

After deploying section 3, wait about 5 minutes and confirm that objects appear under `logs/` in the bucket.

## 6. Monitoring

Metric filters and alarms are defined in `infrastructure/aws/cloudwatch-monitoring.yaml`. They watch the existing `/fitzen/production` log group. Creating them is billable, so do not deploy the stack until that is approved.

| Signal | Log event / field | Alarm intent |
| --- | --- | --- |
| API errors | `http.request` with `statusCode >= 500` | 5xx burst |
| API latency | `http.request.durationMs` p95 | slow gateway/services |
| Auth failures | `auth.login.failed`, `security.unauthenticated` | credential stuffing |
| Redis | `redis.request_failed` | Upstash outage |
| Workers | `job.failed`, `worker.error` | queue processing |
| Cloudinary / media | `media.upload.failed`, `media.delete_failed`, `media.sweep_failed` | media library |
| AI provider | `llm.request.failed`, `llm.request.timeout`, `agent.failed`, `agent.timeout` | model outage |
| Health | `http.request` on `/health/ready` with `statusCode = 503` | process or dependency down |
| Resources | Render/host CPU and memory metrics | instance pressure |

```bash
aws cloudformation deploy --region ap-south-1 \
  --stack-name fitzen-cloudwatch-monitoring \
  --template-file infrastructure/aws/cloudwatch-monitoring.yaml \
  --parameter-overrides LogGroupName=/fitzen/production
```

Application IAM for shipping stays limited to `logs:CreateLogStream` and `logs:PutLogEvents` on `/fitzen/production`. Alarm/SNS administration is a separate operator role. Media storage credentials stay on the media services that already upload to Cloudinary; they are never given to the gateway or Expo.

## 7. Rollback

- Logging: set `LOG_SHIPPING=stdout` and restart. Nothing else changes, because stdout always has the full log.
- Monitoring: `aws cloudformation delete-stack --stack-name fitzen-cloudwatch-monitoring` removes the metric filters, alarms and SNS topic. Application logs are unchanged.
- Archival: `aws cloudformation delete-stack --stack-name fitzen-log-archival` removes the filter, stream and roles. The bucket and its objects are kept.
