/**
 * Live, minimal verification of the cloud integrations. Run with
 * `npm run verify:cloud` from backend/ (reads backend/.env).
 *
 * Writes only what was approved: one CloudWatch log stream
 * (`verification/<date>`) with a few test events, and one tiny Cloudinary
 * image under `<root>/temporary/` that is deleted immediately. S3 checks are
 * read-only. Prints result names and HTTP statuses only: never credentials,
 * account ids, ARNs or provider error messages.
 */
import { randomUUID } from 'node:crypto';
import { CloudWatchLogsClient, DescribeLogGroupsCommand } from '@aws-sdk/client-cloudwatch-logs';
import {
  GetBucketEncryptionCommand,
  GetBucketLifecycleConfigurationCommand,
  GetBucketVersioningCommand,
  GetPublicAccessBlockCommand,
  HeadBucketCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  CloudWatchLogShipper,
  MEDIA_KINDS,
  MediaEnvSchema,
  createCloudinaryClient,
  createLogger,
  parseEnv,
} from '@fitzen/backend-shared';

type Outcome = 'PASS' | 'FAIL' | 'WARN' | 'SKIP';
const results: { check: string; outcome: Outcome; detail: string }[] = [];
const record = (check: string, outcome: Outcome, detail = '') => {
  results.push({ check, outcome, detail });
  console.log(`${outcome.padEnd(4)}  ${check}${detail ? `  (${detail})` : ''}`);
};
const errSummary = (err: unknown) => {
  const e = err as { name?: string; kind?: string; status?: number; $metadata?: { httpStatusCode?: number } };
  return [e.name ?? 'Error', e.kind, e.status ?? e.$metadata?.httpStatusCode].filter(Boolean).join(' ');
};

const region = process.env.AWS_REGION;
const logGroup = process.env.AWS_CLOUDWATCH_LOG_GROUP;
const bucket = process.env.AWS_S3_BUCKET;
const today = new Date().toISOString().slice(0, 10);

function credentials() {
  const staticKeys = Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
  record('aws.credentials', staticKeys || process.env.AWS_PROFILE ? 'PASS' : 'WARN', staticKeys ? 'static keys from env (local only)' : 'default provider chain');
  if (!region) record('aws.region', 'FAIL', 'AWS_REGION not set');
}

async function cloudwatch() {
  if (!region || !logGroup) return record('cloudwatch', 'SKIP', 'AWS_REGION or AWS_CLOUDWATCH_LOG_GROUP not set');
  const client = new CloudWatchLogsClient({ region, maxAttempts: 2 });
  try {
    const found = await client.send(new DescribeLogGroupsCommand({ logGroupNamePrefix: logGroup, limit: 5 }));
    const group = found.logGroups?.find((g) => g.logGroupName === logGroup);
    record('cloudwatch.log_group_exists', group ? 'PASS' : 'FAIL', group ? `retention ${group.retentionInDays ?? 'never expire'} days` : 'not found');
  } catch (err) {
    record('cloudwatch.describe_log_groups', 'WARN', `${errSummary(err)}; not required by the app`);
  }

  // The same shipper the services use, so this exercises the production code path.
  const diagnostics: string[] = [];
  const shipper = new CloudWatchLogShipper({
    client,
    logGroupName: logGroup,
    logStreamName: `verification/${today}`,
    diagnostic: (event, fields) => diagnostics.push(`${event} ${String(fields.errName ?? fields.reason ?? '')}`.trim()),
  });
  const logger = createLogger('verify-cloud', 'info', shipper, { environment: 'verification' });
  const runId = randomUUID();
  logger.info({ event: 'verification.started', runId }, 'cloud verification started');
  logger.warn({ event: 'verification.redaction_check', runId, password: 'not-a-real-password', authorization: 'Bearer not-real' }, 'redaction check');
  logger.info({ event: 'verification.completed', runId, durationMs: 1 }, 'cloud verification event');
  await shipper.close(15_000);
  const stats = shipper.stats();
  record(
    'cloudwatch.put_log_events',
    stats.sent === 3 ? 'PASS' : 'FAIL',
    `stream verification/${today}, sent ${stats.sent}, dropped ${stats.dropped}${diagnostics.length ? `, ${diagnostics.join('; ')}` : ''}`,
  );
}

async function s3() {
  if (!region || !bucket) return record('s3', 'SKIP', 'AWS_REGION or AWS_S3_BUCKET not set');
  const client = new S3Client({ region, maxAttempts: 2 });
  const check = async (name: string, run: () => Promise<string>) => {
    try {
      record(name, 'PASS', await run());
    } catch (err) {
      const summary = errSummary(err);
      const notConfigured = /NoSuchLifecycleConfiguration|ServerSideEncryptionConfigurationNotFound|NoSuchPublicAccessBlockConfiguration/.test(summary);
      record(name, notConfigured ? 'FAIL' : 'WARN', notConfigured ? `${summary}: not configured` : `${summary}: could not read (permission?)`);
    }
  };
  await check('s3.bucket_reachable', async () => {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    return 'HeadBucket ok';
  });
  await check('s3.default_encryption', async () => {
    const out = await client.send(new GetBucketEncryptionCommand({ Bucket: bucket }));
    return out.ServerSideEncryptionConfiguration?.Rules?.map((r) => r.ApplyServerSideEncryptionByDefault?.SSEAlgorithm).join(',') ?? 'unknown';
  });
  await check('s3.public_access_block', async () => {
    const cfg = (await client.send(new GetPublicAccessBlockCommand({ Bucket: bucket }))).PublicAccessBlockConfiguration;
    const all = Boolean(cfg?.BlockPublicAcls && cfg.IgnorePublicAcls && cfg.BlockPublicPolicy && cfg.RestrictPublicBuckets);
    if (!all) throw Object.assign(new Error(), { name: 'PublicAccessNotFullyBlocked' });
    return 'all four settings on';
  });
  await check('s3.versioning', async () => (await client.send(new GetBucketVersioningCommand({ Bucket: bucket }))).Status ?? 'never enabled');
  await check('s3.lifecycle', async () => {
    const rules = (await client.send(new GetBucketLifecycleConfigurationCommand({ Bucket: bucket }))).Rules ?? [];
    return `${rules.length} rule(s); expiration ${rules.some((r) => r.Expiration) ? 'set' : 'not set'}`;
  });
}

// 1×1 PNG, generated content (no user data).
const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

async function cloudinary() {
  const env = parseEnv(MediaEnvSchema, { ...process.env, NODE_ENV: 'development', CLOUDINARY_ROOT_FOLDER: 'fitzen' });
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return record('cloudinary', 'SKIP', 'CLOUDINARY_* not set');
  }
  const client = createCloudinaryClient({ cloudName: env.CLOUDINARY_CLOUD_NAME, apiKey: env.CLOUDINARY_API_KEY, apiSecret: env.CLOUDINARY_API_SECRET });
  try {
    await client.ping();
    record('cloudinary.credentials', 'PASS', 'Admin API ping ok');
  } catch (err) {
    record('cloudinary.credentials', 'FAIL', errSummary(err));
    return;
  }

  const variant = MEDIA_KINDS.temporary.variants.full;
  const publicId = `fitzen/${MEDIA_KINDS.temporary.folder}/verify-${randomUUID()}`;
  let uploaded = false;
  try {
    const result = await client.upload({ bytes: TINY_PNG, mimeType: 'image/png', publicId, resourceType: 'image', eager: [variant.transformation] });
    uploaded = true;
    record('cloudinary.upload_authenticated', 'PASS', `${result.bytes} bytes, ${result.width}x${result.height}, folder fitzen/temporary`);

    const ours = client.deliveryUrl(publicId, { resourceType: 'image', format: variant.format, transformation: variant.transformation });
    const sigOf = (url: string | undefined) => url?.match(/\/(s--[A-Za-z0-9_-]{8}--)\//)?.[1];
    record('cloudinary.signature_matches_provider', sigOf(ours) && sigOf(ours) === sigOf(result.eagerUrls[0]) ? 'PASS' : 'FAIL');

    const unsigned = await fetch(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/authenticated/${publicId}.png`);
    record('cloudinary.unsigned_access_blocked', unsigned.status === 401 || unsigned.status === 404 ? 'PASS' : 'FAIL', `HTTP ${unsigned.status}`);

    const fetched = await client.fetchDerived(publicId, { resourceType: 'image', format: variant.format, transformation: variant.transformation, maxBytes: variant.maxBytes });
    record('cloudinary.signed_delivery', fetched.mimeType === 'image/jpeg' ? 'PASS' : 'FAIL', `${fetched.mimeType}, ${fetched.data.length} bytes`);
  } catch (err) {
    record('cloudinary.upload_or_delivery', 'FAIL', errSummary(err));
  } finally {
    try {
      const first = await client.destroy(publicId, 'image');
      const second = await client.destroy(publicId, 'image');
      record('cloudinary.cleanup', uploaded ? (first === 'deleted' && second === 'not_found' ? 'PASS' : 'FAIL') : 'PASS', `test asset ${first}`);
    } catch (err) {
      record('cloudinary.cleanup', 'FAIL', `${errSummary(err)}; delete ${publicId} manually`);
    }
  }
}

async function main() {
  console.log(`FitZen cloud verification ${new Date().toISOString()}\n`);
  credentials();
  await cloudwatch();
  await s3();
  await cloudinary();
  const failed = results.filter((r) => r.outcome === 'FAIL').length;
  console.log(`\n${results.length} checks, ${failed} failed, ${results.filter((r) => r.outcome === 'WARN').length} warnings`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((err) => {
  console.error(`verification aborted: ${errSummary(err)}`);
  process.exitCode = 1;
});
