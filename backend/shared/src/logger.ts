import { pino, type DestinationStream, type Logger } from 'pino';
import { currentContext } from './observability/context';

/**
 * Paths that must never reach logs: credentials, OTPs, tokens, provider
 * secrets, health data and AI prompt/response text. Services should still
 * avoid passing request bodies to the logger at all.
 */
const SENSITIVE_KEYS = [
  'password',
  'newPassword',
  'passwordHash',
  'code',
  'otp',
  'token',
  'accessToken',
  'refreshToken',
  'resetToken',
  'idToken',
  'authorization',
  'cookie',
  'set-cookie',
  'apiKey',
  'api_key',
  'apiSecret',
  'api_secret',
  'secret',
  'clientSecret',
  'signature',
  'accessKeyId',
  'secretAccessKey',
  'sessionToken',
  'credentials',
  'healthConditions',
  'injuries',
  'health',
  'email',
  // AI text: prompts, inputs and model output may contain private user data.
  'prompt',
  'system',
  'messages',
  'completion',
  'llmInput',
  'llmOutput',
  'toolArgs',
  'toolResult',
  'secureUrl',
  'signedUrl',
  'deliveryUrl',
  'thumbnailUrl',
  'uploadUrl',
  'cloudinaryUrl',
];

export const REDACT_PATHS = [
  ...SENSITIVE_KEYS,
  ...SENSITIVE_KEYS.map((key) => `*.${key}`),
  ...SENSITIVE_KEYS.map((key) => `*.*.${key}`),
  'headers.authorization',
  'headers.cookie',
  'headers["x-internal-auth"]',
  'headers["x-service-auth"]',
  'headers["x-api-key"]',
  'req.headers.authorization',
  'req.headers.cookie',
];

/** Secret-shaped values that are scrubbed wherever they appear in a string. */
const VALUE_PATTERNS: [RegExp, string][] = [
  [/(mongodb(?:\+srv)?:\/\/)[^@/\s]+@/gi, '$1[REDACTED]@'],
  [/(rediss?:\/\/)[^@/\s]*@/gi, '$1[REDACTED]@'],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]'],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '[REDACTED_AWS_KEY]'],
  [/\bgsk_[A-Za-z0-9]{16,}\b/g, '[REDACTED_KEY]'],
  [/\btvly-[A-Za-z0-9-]{10,}\b/g, '[REDACTED_KEY]'],
  [/((?:api[_-]?key|api[_-]?secret|secret|token|signature|password|x-amz-[a-z-]+)=)[^&\s"']+/gi, '$1[REDACTED]'],
  [/https:\/\/(?:res|api)\.cloudinary\.com\/[^\s"']+/gi, '[CLOUDINARY_URL]'],
  [/s--[A-Za-z0-9_-]{8}--/g, '[REDACTED_SIG]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]'],
];

const MAX_STRING = 2_000;
const MAX_DEPTH = 5;
const MAX_ARRAY = 50;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g;

/**
 * Makes an untrusted string (LLM output, provider error text, headers) safe to
 * log: no control characters or line breaks that could forge log lines, no
 * secret-shaped values, bounded length.
 */
export function sanitizeLogText(value: string, max = MAX_STRING): string {
  let out = value.replace(CONTROL_CHARS, ' ').replace(/[\r\n\t]+/g, ' ');
  for (const [pattern, replacement] of VALUE_PATTERNS) out = out.replace(pattern, replacement);
  return out.length > max ? `${out.slice(0, max)}…[truncated]` : out;
}

const normalizeKey = (key: string) => key.toLowerCase().replace(/[^a-z]/g, '');
const SENSITIVE_NORMALIZED = new Set(SENSITIVE_KEYS.map(normalizeKey));
/** Catches spellings the exact paths miss (AWS_SECRET_ACCESS_KEY, X-Api-Key, csrfToken). Counters like inputTokens do not match. */
const SENSITIVE_SUFFIX = /(password|passwordhash|secret|token|apikey|accesskey|accesskeyid|authorization|cookie|credentials?|signature)$/;
const isSensitiveKey = (key: string) => {
  const normalized = normalizeKey(key);
  return SENSITIVE_NORMALIZED.has(normalized) || SENSITIVE_SUFFIX.test(normalized);
};

function scrub(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return sanitizeLogText(value);
  if (value === null || typeof value !== 'object' || depth >= MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.slice(0, MAX_ARRAY).map((item) => scrub(item, depth + 1));
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) out[key] = isSensitiveKey(key) ? '[REDACTED]' : scrub(item, depth + 1);
  return out;
}

export type { Logger };

export type LoggerOptions = {
  environment?: string;
};

/** Correlation fields from the current request or job, added to every line. */
function contextFields() {
  const ctx = currentContext();
  if (!ctx) return {};
  return {
    requestId: ctx.requestId,
    correlationId: ctx.correlationId,
    traceId: ctx.traceId,
    spanId: ctx.spanId,
    ...(ctx.userId ? { userId: ctx.userId } : {}),
    ...(ctx.jobId ? { jobId: ctx.jobId } : {}),
  };
}

export function loggerOptions(service: string, level: string, options: LoggerOptions = {}) {
  return {
    name: service,
    level,
    base: { service, environment: options.environment ?? process.env.NODE_ENV ?? 'development' },
    messageKey: 'message',
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
    mixin: contextFields,
    formatters: {
      level: (label: string) => ({ level: label }),
      log: (object: Record<string, unknown>) => {
        const scrubbed = scrub(object, 0) as Record<string, unknown>;
        if (typeof scrubbed.event === 'string' && scrubbed.operation == null) scrubbed.operation = scrubbed.event;
        if (scrubbed.statusCode == null && typeof scrubbed.status === 'number') scrubbed.statusCode = scrubbed.status;
        return scrubbed;
      },
    },
    hooks: {
      logMethod(this: Logger, args: unknown[], method: (...a: unknown[]) => void) {
        method.apply(
          this,
          args.map((arg) => (typeof arg === 'string' ? sanitizeLogText(arg, 500) : arg)),
        );
      },
    },
  };
}

export function createLogger(service: string, level = 'info', destination?: DestinationStream, options: LoggerOptions = {}): Logger {
  const opts = loggerOptions(service, level, options);
  return destination ? pino(opts, destination) : pino(opts);
}
