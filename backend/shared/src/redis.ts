import { ConfigError } from './env';
import type { Logger } from './logger';

export type RedisArg = string | number;

type StoreValue = { value: string; expiresAt: number | null };
type ListValue = { items: string[]; expiresAt: number | null };
type ZSetValue = { scores: Map<string, number>; expiresAt: number | null };

type MemoryDb = {
  strings: Map<string, StoreValue>;
  lists: Map<string, ListValue>;
  zsets: Map<string, ZSetValue>;
};

const memoryDb = (): MemoryDb => ({ strings: new Map(), lists: new Map(), zsets: new Map() });

/** Process-wide store so every test client sees the same data, like one Redis. */
let sharedMemory: MemoryDb | undefined;

function now() {
  return Date.now();
}

function alive<T extends { expiresAt: number | null }>(entry: T | undefined): T | undefined {
  if (!entry) return undefined;
  if (entry.expiresAt != null && entry.expiresAt <= now()) return undefined;
  return entry;
}

function globMatch(pattern: string, key: string) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`).test(key);
}

export type RedisPipeline = {
  set(key: string, value: string, ...args: RedisArg[]): RedisPipeline;
  incr(key: string): RedisPipeline;
  incrby(key: string, amount: number): RedisPipeline;
  decr(key: string): RedisPipeline;
  expire(key: string, seconds: number): RedisPipeline;
  exec(): Promise<[Error | null, unknown][]>;
};

/**
 * Command surface used by rate limits, session revocation, budgets and queues.
 * Backed by Upstash Redis over HTTPS, or an in-process store when NODE_ENV=test.
 */
export type RedisClient = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: RedisArg[]): Promise<'OK' | null>;
  del(...keys: string[]): Promise<number>;
  exists(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  incrby(key: string, amount: number): Promise<number>;
  decr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
  mget(...keys: string[]): Promise<(string | null)[]>;
  lpush(key: string, ...values: string[]): Promise<number>;
  rpop(key: string): Promise<string | null>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
  llen(key: string): Promise<number>;
  lrem(key: string, count: number, value: string): Promise<number>;
  zadd(key: string, score: number, member: string): Promise<number>;
  zrangebyscore(key: string, min: number | string, max: number | string): Promise<string[]>;
  zrem(key: string, ...members: string[]): Promise<number>;
  zcard(key: string): Promise<number>;
  keys(pattern: string): Promise<string[]>;
  flushdb(): Promise<void>;
  ping(): Promise<string>;
  quit(): Promise<void>;
  pipeline(): RedisPipeline;
  multi(): RedisPipeline;
};

export type UpstashRedisConfig = {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
};

function requiredUpstash(config: UpstashRedisConfig) {
  const url = config.UPSTASH_REDIS_REST_URL?.trim().replace(/^"|"$/g, '');
  const token = config.UPSTASH_REDIS_REST_TOKEN?.trim().replace(/^"|"$/g, '');
  if (!url || !token) {
    throw new ConfigError('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required.');
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ConfigError('UPSTASH_REDIS_REST_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new ConfigError('UPSTASH_REDIS_REST_URL must be an https:// Upstash REST URL.');
  }
  return { url: url.replace(/\/$/, ''), token, host: parsed.host };
}

function memoryClient(db: MemoryDb): RedisClient {
  const sweep = () => {
    for (const [key, entry] of db.strings) if (!alive(entry)) db.strings.delete(key);
    for (const [key, entry] of db.lists) if (!alive(entry)) db.lists.delete(key);
    for (const [key, entry] of db.zsets) if (!alive(entry)) db.zsets.delete(key);
  };

  const getString = (key: string) => {
    const entry = alive(db.strings.get(key));
    if (!entry) db.strings.delete(key);
    return entry?.value ?? null;
  };

  const setString = (key: string, value: string, expiresAt: number | null) => {
    db.lists.delete(key);
    db.zsets.delete(key);
    db.strings.set(key, { value, expiresAt });
  };

  const client: RedisClient = {
    async get(key) {
      return getString(key);
    },
    async set(key, value, ...args) {
      let expiresAt: number | null = null;
      let nx = false;
      for (let i = 0; i < args.length; i += 1) {
        const flag = String(args[i]).toUpperCase();
        if (flag === 'EX') expiresAt = now() + Number(args[++i]) * 1000;
        else if (flag === 'PX') expiresAt = now() + Number(args[++i]);
        else if (flag === 'NX') nx = true;
      }
      if (nx && getString(key) != null) return null;
      setString(key, value, expiresAt);
      return 'OK';
    },
    async del(...keys) {
      let n = 0;
      for (const key of keys) {
        if (db.strings.delete(key) || db.lists.delete(key) || db.zsets.delete(key)) n += 1;
      }
      return n;
    },
    async exists(key) {
      return getString(key) != null || alive(db.lists.get(key)) || alive(db.zsets.get(key)) ? 1 : 0;
    },
    async incr(key) {
      return client.incrby(key, 1);
    },
    async incrby(key, amount) {
      const current = Number(getString(key) ?? 0);
      const next = current + amount;
      const existing = alive(db.strings.get(key));
      setString(key, String(next), existing?.expiresAt ?? null);
      return next;
    },
    async decr(key) {
      return client.incrby(key, -1);
    },
    async expire(key, seconds) {
      const string = alive(db.strings.get(key));
      if (string) {
        string.expiresAt = now() + seconds * 1000;
        return 1;
      }
      const list = alive(db.lists.get(key));
      if (list) {
        list.expiresAt = now() + seconds * 1000;
        return 1;
      }
      const zset = alive(db.zsets.get(key));
      if (zset) {
        zset.expiresAt = now() + seconds * 1000;
        return 1;
      }
      return 0;
    },
    async ttl(key) {
      const entry = alive(db.strings.get(key)) ?? alive(db.lists.get(key)) ?? alive(db.zsets.get(key));
      if (!entry) return -2;
      if (entry.expiresAt == null) return -1;
      return Math.max(0, Math.ceil((entry.expiresAt - now()) / 1000));
    },
    async mget(...keys) {
      return keys.map((key) => getString(key));
    },
    async lpush(key, ...values) {
      let list = alive(db.lists.get(key));
      if (!list) {
        list = { items: [], expiresAt: null };
        db.lists.set(key, list);
        db.strings.delete(key);
      }
      list.items.unshift(...values);
      return list.items.length;
    },
    async rpop(key) {
      const list = alive(db.lists.get(key));
      if (!list || list.items.length === 0) return null;
      return list.items.pop() ?? null;
    },
    async lrange(key, start, stop) {
      const list = alive(db.lists.get(key));
      if (!list) return [];
      const end = stop < 0 ? list.items.length + stop : stop;
      return list.items.slice(start, end + 1);
    },
    async llen(key) {
      return alive(db.lists.get(key))?.items.length ?? 0;
    },
    async lrem(key, count, value) {
      const list = alive(db.lists.get(key));
      if (!list) return 0;
      let removed = 0;
      if (count === 0) {
        const next = list.items.filter((item) => {
          if (item === value) {
            removed += 1;
            return false;
          }
          return true;
        });
        list.items = next;
        return removed;
      }
      const fromLeft = count > 0;
      const limit = Math.abs(count);
      const next: string[] = [];
      const source = fromLeft ? list.items : [...list.items].reverse();
      for (const item of source) {
        if (item === value && removed < limit) {
          removed += 1;
          continue;
        }
        next.push(item);
      }
      list.items = fromLeft ? next : next.reverse();
      return removed;
    },
    async zadd(key, score, member) {
      let zset = alive(db.zsets.get(key));
      if (!zset) {
        zset = { scores: new Map(), expiresAt: null };
        db.zsets.set(key, zset);
      }
      const added = zset.scores.has(member) ? 0 : 1;
      zset.scores.set(member, score);
      return added;
    },
    async zrangebyscore(key, min, max) {
      const zset = alive(db.zsets.get(key));
      if (!zset) return [];
      const lo = min === '-inf' ? -Infinity : Number(min);
      const hi = max === '+inf' ? Infinity : Number(max);
      return [...zset.scores.entries()]
        .filter(([, score]) => score >= lo && score <= hi)
        .sort((a, b) => a[1] - b[1])
        .map(([member]) => member);
    },
    async zrem(key, ...members) {
      const zset = alive(db.zsets.get(key));
      if (!zset) return 0;
      let n = 0;
      for (const member of members) if (zset.scores.delete(member)) n += 1;
      return n;
    },
    async zcard(key) {
      return alive(db.zsets.get(key))?.scores.size ?? 0;
    },
    async keys(pattern) {
      sweep();
      return [...db.strings.keys(), ...db.lists.keys(), ...db.zsets.keys()].filter((key) => globMatch(pattern, key));
    },
    async flushdb() {
      db.strings.clear();
      db.lists.clear();
      db.zsets.clear();
    },
    async ping() {
      return 'PONG';
    },
    async quit() {},
    pipeline() {
      return buffered(client);
    },
    multi() {
      return buffered(client);
    },
  };
  return client;
}

function buffered(client: RedisClient): RedisPipeline {
  const ops: (() => Promise<unknown>)[] = [];
  const pipe: RedisPipeline = {
    set(key, value, ...args) {
      ops.push(() => client.set(key, value, ...args));
      return pipe;
    },
    incr(key) {
      ops.push(() => client.incr(key));
      return pipe;
    },
    incrby(key, amount) {
      ops.push(() => client.incrby(key, amount));
      return pipe;
    },
    decr(key) {
      ops.push(() => client.decr(key));
      return pipe;
    },
    expire(key, seconds) {
      ops.push(() => client.expire(key, seconds));
      return pipe;
    },
    async exec() {
      const out: [Error | null, unknown][] = [];
      for (const op of ops) {
        try {
          out.push([null, await op()]);
        } catch (err) {
          out.push([err as Error, null]);
        }
      }
      return out;
    },
  };
  return pipe;
}

function upstashClient(url: string, token: string, logger: Logger, name: string): RedisClient {
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

  const commandName = (args: RedisArg[]) => String(args[0] ?? 'unknown').toUpperCase();

  const run = async (args: RedisArg[]): Promise<unknown> => {
    const started = Date.now();
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        const detail = (await response.text().catch(() => '')).slice(0, 180);
        throw new Error(detail ? `Upstash HTTP ${response.status}: ${detail}` : `Upstash HTTP ${response.status}`);
      }
      const payload = (await response.json()) as { result?: unknown; error?: string };
      if (payload.error) throw new Error(payload.error);
      return payload.result ?? null;
    } catch (err) {
      logger.warn(
        { event: 'redis.request_failed', operation: commandName(args), client: name, durationMs: Date.now() - started, errName: (err as Error).name, errMessage: (err as Error).message },
        'redis request failed',
      );
      throw err;
    }
  };

  const pipelineRun = async (commands: RedisArg[][]): Promise<[Error | null, unknown][]> => {
    const started = Date.now();
    try {
      const response = await fetch(`${url}/pipeline`, {
        method: 'POST',
        headers,
        body: JSON.stringify(commands),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        const detail = (await response.text().catch(() => '')).slice(0, 180);
        throw new Error(detail ? `Upstash HTTP ${response.status}: ${detail}` : `Upstash HTTP ${response.status}`);
      }
      const payload = (await response.json()) as { result?: unknown; error?: string }[];
      return payload.map((row) => (row.error ? [new Error(row.error), null] : [null, row.result ?? null]));
    } catch (err) {
      logger.warn(
        { event: 'redis.request_failed', operation: 'PIPELINE', client: name, durationMs: Date.now() - started, errName: (err as Error).name, errMessage: (err as Error).message },
        'redis request failed',
      );
      throw err;
    }
  };

  const asString = (value: unknown) => (value == null ? null : String(value));
  const asNumber = (value: unknown) => Number(value ?? 0);

  const client: RedisClient = {
    async get(key) {
      return asString(await run(['GET', key]));
    },
    async set(key, value, ...args) {
      const result = await run(['SET', key, value, ...args]);
      return result == null ? null : 'OK';
    },
    async del(...keys) {
      if (keys.length === 0) return 0;
      return asNumber(await run(['DEL', ...keys]));
    },
    async exists(key) {
      return asNumber(await run(['EXISTS', key]));
    },
    async incr(key) {
      return asNumber(await run(['INCR', key]));
    },
    async incrby(key, amount) {
      return asNumber(await run(['INCRBY', key, amount]));
    },
    async decr(key) {
      return asNumber(await run(['DECR', key]));
    },
    async expire(key, seconds) {
      return asNumber(await run(['EXPIRE', key, seconds]));
    },
    async ttl(key) {
      return asNumber(await run(['TTL', key]));
    },
    async mget(...keys) {
      const result = (await run(['MGET', ...keys])) as unknown[];
      return (result ?? []).map((value) => asString(value));
    },
    async lpush(key, ...values) {
      return asNumber(await run(['LPUSH', key, ...values]));
    },
    async rpop(key) {
      return asString(await run(['RPOP', key]));
    },
    async lrange(key, start, stop) {
      const result = (await run(['LRANGE', key, start, stop])) as unknown[];
      return (result ?? []).map(String);
    },
    async llen(key) {
      return asNumber(await run(['LLEN', key]));
    },
    async lrem(key, count, value) {
      return asNumber(await run(['LREM', key, count, value]));
    },
    async zadd(key, score, member) {
      return asNumber(await run(['ZADD', key, score, member]));
    },
    async zrangebyscore(key, min, max) {
      const result = (await run(['ZRANGEBYSCORE', key, min, max])) as unknown[];
      return (result ?? []).map(String);
    },
    async zrem(key, ...members) {
      if (members.length === 0) return 0;
      return asNumber(await run(['ZREM', key, ...members]));
    },
    async zcard(key) {
      return asNumber(await run(['ZCARD', key]));
    },
    async keys(pattern) {
      const result = (await run(['KEYS', pattern])) as unknown[];
      return (result ?? []).map(String);
    },
    async flushdb() {
      throw new Error('FLUSHDB is disabled on Upstash');
    },
    async ping() {
      const result = await run(['PING']);
      return String(result ?? '');
    },
    async quit() {},
    pipeline() {
      return upstashBuffered(pipelineRun);
    },
    multi() {
      return upstashBuffered(pipelineRun);
    },
  };

  logger.info({ redis: new URL(url).host, client: name }, 'upstash redis ready');
  return client;
}

function upstashBuffered(pipelineRun: (commands: RedisArg[][]) => Promise<[Error | null, unknown][]>): RedisPipeline {
  const commands: RedisArg[][] = [];
  const pipe: RedisPipeline = {
    set(key, value, ...args) {
      commands.push(['SET', key, value, ...args]);
      return pipe;
    },
    incr(key) {
      commands.push(['INCR', key]);
      return pipe;
    },
    incrby(key, amount) {
      commands.push(['INCRBY', key, amount]);
      return pipe;
    },
    decr(key) {
      commands.push(['DECR', key]);
      return pipe;
    },
    expire(key, seconds) {
      commands.push(['EXPIRE', key, seconds]);
      return pipe;
    },
    exec() {
      return pipelineRun(commands);
    },
  };
  return pipe;
}

/**
 * Opens Redis through the Upstash REST API. Tests use an in-process store so
 * they never need a local redis-server or the live Upstash database.
 */
export function createRedis(
  config: UpstashRedisConfig,
  options: { logger: Logger; name: string },
): RedisClient {
  if (process.env.NODE_ENV === 'test') {
    sharedMemory ??= memoryDb();
    return memoryClient(sharedMemory);
  }
  const { url, token } = requiredUpstash(config);
  return upstashClient(url, token, options.logger, options.name);
}

export async function pingRedis(client: RedisClient) {
  const reply = await client.ping();
  if (reply !== 'PONG') throw new Error('unexpected redis ping reply');
}
