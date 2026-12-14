import { CreateLogStreamCommand, PutLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';

/** The subset of CloudWatchLogsClient the shipper uses (injectable for tests). */
export type LogsSender = { send(command: CreateLogStreamCommand | PutLogEventsCommand): Promise<unknown> };

export type CloudWatchShipperOptions = {
  client: LogsSender;
  logGroupName: string;
  logStreamName: string;
  flushIntervalMs?: number;
  maxBatchEvents?: number;
  maxBatchBytes?: number;
  maxQueueEvents?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  random?: () => number;
  /** Shipper's own problems; never routed back through the shipper. Defaults to stderr. */
  diagnostic?: (event: string, fields: Record<string, unknown>) => void;
};

export type ShipperState = 'starting' | 'ready' | 'disabled' | 'closed';
export type ShipperStats = { state: ShipperState; queued: number; sent: number; dropped: number; failedBatches: number; retries: number };

type LogEvent = { timestamp: number; message: string };

/** CloudWatch adds 26 bytes per event to the batch size. */
const EVENT_OVERHEAD = 26;
const MAX_EVENT_BYTES = 256 * 1024 - EVENT_OVERHEAD;
const RETRYABLE = new Set([
  'ThrottlingException',
  'ServiceUnavailableException',
  'InternalFailure',
  'InternalServerError',
  'RequestTimeout',
  'RequestTimeoutException',
  'TimeoutError',
  'LimitExceededException',
]);
const FATAL = new Set(['AccessDeniedException', 'UnrecognizedClientException', 'InvalidSignatureException', 'ResourceNotFoundException']);

function errorInfo(err: unknown) {
  const e = err as { name?: string; code?: string; $metadata?: { httpStatusCode?: number } };
  return { name: e?.name ?? 'Error', status: e?.$metadata?.httpStatusCode, code: e?.code };
}

function isRetryable(err: unknown) {
  const { name, status, code } = errorInfo(err);
  if (RETRYABLE.has(name)) return true;
  if (status !== undefined && status >= 500) return true;
  // Network failures carry no HTTP status.
  return status === undefined && !FATAL.has(name) && (code !== undefined || name === 'Error' || name === 'TypeError');
}

const defaultDiagnostic = (event: string, fields: Record<string, unknown>) => {
  process.stderr.write(`${JSON.stringify({ level: 'warn', service: 'log-shipper', event, timestamp: new Date().toISOString(), ...fields })}\n`);
};

/**
 * Ships pino lines to one CloudWatch log stream without slowing requests:
 * `write` only appends to a bounded queue; a timer sends batches with
 * exponential backoff and jitter. On overflow or permanent failure events are
 * dropped and counted (stdout still has them). Never throws to the caller.
 */
export class CloudWatchLogShipper {
  private queue: LogEvent[] = [];
  private state: ShipperState = 'starting';
  private flushing: Promise<void> | null = null;
  private timer: NodeJS.Timeout | null = null;
  private lastTimestamp = 0;
  private droppedSinceReport = 0;
  /** Events taken off the queue whose PutLogEvents call has not finished. */
  private inFlight = 0;
  private counters = { sent: 0, dropped: 0, failedBatches: 0, retries: 0 };
  private readonly o: Required<Omit<CloudWatchShipperOptions, 'client' | 'logGroupName' | 'logStreamName'>> & CloudWatchShipperOptions;

  constructor(options: CloudWatchShipperOptions) {
    this.o = {
      flushIntervalMs: 2_000,
      maxBatchEvents: 1_000,
      maxBatchBytes: 900_000,
      maxQueueEvents: 10_000,
      maxAttempts: 5,
      baseDelayMs: 200,
      maxDelayMs: 10_000,
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      now: Date.now,
      random: Math.random,
      diagnostic: defaultDiagnostic,
      ...options,
    };
    this.timer = setInterval(() => void this.flush(), this.o.flushIntervalMs);
    this.timer.unref();
  }

  /** pino destination API. Synchronous and O(1). */
  write(line: string): boolean {
    if (this.state === 'disabled' || this.state === 'closed') return true;
    if (this.queue.length >= this.o.maxQueueEvents) {
      this.counters.dropped += 1;
      this.droppedSinceReport += 1;
      return true;
    }
    let message = line.endsWith('\n') ? line.slice(0, -1) : line;
    if (Buffer.byteLength(message) > MAX_EVENT_BYTES) message = `${message.slice(0, MAX_EVENT_BYTES / 4)}…[truncated]`;
    // CloudWatch requires non-decreasing timestamps within a batch.
    const timestamp = Math.max(this.o.now(), this.lastTimestamp);
    this.lastTimestamp = timestamp;
    this.queue.push({ timestamp, message });
    if (this.queue.length >= this.o.maxBatchEvents) void this.flush();
    return true;
  }

  stats(): ShipperStats {
    return { state: this.state, queued: this.queue.length, ...this.counters };
  }

  /** Sends everything queued so far. Concurrent calls share one in-flight flush. */
  flush(): Promise<void> {
    if (!this.flushing) {
      this.flushing = this.drain().finally(() => {
        this.flushing = null;
      });
    }
    return this.flushing;
  }

  /** Stops the timer and flushes what is left, waiting at most `timeoutMs`. */
  async close(timeoutMs = 5_000): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    let timeout: NodeJS.Timeout | undefined;
    await Promise.race([
      (async () => {
        // Stop as soon as a pass makes no progress, so an unreachable endpoint cannot spin here.
        let previous = Number.POSITIVE_INFINITY;
        while (this.queue.length && this.state !== 'disabled' && this.queue.length < previous) {
          previous = this.queue.length;
          await this.flush();
        }
      })(),
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, timeoutMs);
      }),
    ]);
    clearTimeout(timeout);
    const lost = this.queue.length + this.inFlight;
    if (lost) {
      this.counters.dropped += this.queue.length;
      this.o.diagnostic('logging.shutdown_dropped', { count: lost });
      this.queue = [];
    }
    this.state = 'closed';
  }

  private reportDrops() {
    if (!this.droppedSinceReport) return;
    const count = this.droppedSinceReport;
    this.droppedSinceReport = 0;
    this.o.diagnostic('logging.events_dropped', { count, reason: 'queue_full' });
    const timestamp = Math.max(this.o.now(), this.lastTimestamp);
    this.lastTimestamp = timestamp;
    this.queue.push({
      timestamp,
      message: JSON.stringify({ level: 'warn', event: 'logging.events_dropped', count, timestamp: new Date(timestamp).toISOString() }),
    });
  }

  private async ensureStream(): Promise<boolean> {
    if (this.state === 'ready') return true;
    if (this.state === 'disabled' || this.state === 'closed') return false;
    try {
      await this.o.client.send(new CreateLogStreamCommand({ logGroupName: this.o.logGroupName, logStreamName: this.o.logStreamName }));
    } catch (err) {
      const info = errorInfo(err);
      if (info.name !== 'ResourceAlreadyExistsException') {
        if (isRetryable(err)) return false;
        // Missing log group or no permission: stop trying, keep stdout.
        this.disable(info.name === 'ResourceNotFoundException' ? 'log_group_not_found' : 'not_authorized', info);
        return false;
      }
    }
    this.state = 'ready';
    return true;
  }

  private disable(reason: string, info: Record<string, unknown>) {
    this.state = 'disabled';
    this.counters.dropped += this.queue.length;
    this.queue = [];
    this.o.diagnostic('logging.cloudwatch_disabled', { reason, errName: info.name, status: info.status });
  }

  private takeBatch(): LogEvent[] {
    let bytes = 0;
    let count = 0;
    const first = this.queue[0]?.timestamp ?? 0;
    for (const event of this.queue) {
      const size = Buffer.byteLength(event.message) + EVENT_OVERHEAD;
      if (count >= this.o.maxBatchEvents || bytes + size > this.o.maxBatchBytes) break;
      // A batch may not span more than 24 hours.
      if (event.timestamp - first > 23 * 60 * 60 * 1000) break;
      bytes += size;
      count += 1;
    }
    return this.queue.splice(0, Math.max(count, this.queue.length ? 1 : 0));
  }

  private async drain() {
    this.reportDrops();
    while (this.queue.length) {
      if (!(await this.ensureStream())) return;
      const batch = this.takeBatch();
      this.inFlight = batch.length;
      const ok = await this.sendWithRetry(batch).finally(() => {
        this.inFlight = 0;
      });
      if (!ok) {
        this.counters.failedBatches += 1;
        this.counters.dropped += batch.length;
        if (this.state === 'disabled') return;
      } else {
        this.counters.sent += batch.length;
      }
    }
  }

  private async sendWithRetry(batch: LogEvent[]): Promise<boolean> {
    let recreated = false;
    for (let attempt = 1; ; attempt += 1) {
      try {
        const result = (await this.o.client.send(
          new PutLogEventsCommand({ logGroupName: this.o.logGroupName, logStreamName: this.o.logStreamName, logEvents: batch }),
        )) as { rejectedLogEventsInfo?: Record<string, number> } | undefined;
        if (result?.rejectedLogEventsInfo) {
          this.o.diagnostic('logging.events_rejected', { fields: Object.keys(result.rejectedLogEventsInfo) });
        }
        return true;
      } catch (err) {
        const info = errorInfo(err);
        if (info.name === 'ResourceNotFoundException' && !recreated) {
          // The stream was deleted; recreate it once. A missing group disables shipping.
          recreated = true;
          this.state = 'starting';
          if (await this.ensureStream()) continue;
          return false;
        }
        if (info.name === 'DataAlreadyAcceptedException') return true;
        if (!isRetryable(err) || attempt >= this.o.maxAttempts) {
          this.o.diagnostic('logging.batch_failed', { errName: info.name, status: info.status, attempts: attempt, events: batch.length });
          if (FATAL.has(info.name) && info.name !== 'ResourceNotFoundException') this.disable('not_authorized', info);
          return false;
        }
        this.counters.retries += 1;
        const cap = Math.min(this.o.maxDelayMs, this.o.baseDelayMs * 2 ** attempt);
        await this.o.sleep(Math.round(this.o.random() * cap));
      }
    }
  }
}
