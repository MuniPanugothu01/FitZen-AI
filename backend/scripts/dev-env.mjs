import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function readBackendEnvValue(root, name) {
  if (process.env[name]) return process.env[name];
  const envFile = join(root, '.env');
  if (!existsSync(envFile)) return undefined;
  const line = readFileSync(envFile, 'utf8')
    .split(/\r?\n/)
    .find((entry) => entry.trimStart().startsWith(`${name}=`));
  if (!line) return undefined;
  const value = line.slice(line.indexOf('=') + 1).trim();
  if (value.length >= 2 && ['"', "'"].includes(value[0]) && value.at(-1) === value[0]) {
    return value.slice(1, -1);
  }
  return value;
}

export function getRedisEndpoint(root) {
  const raw = readBackendEnvValue(root, 'REDIS_URL');
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') return null;
    const host = url.hostname.replace(/^\[|\]$/g, '');
    return {
      host,
      port: Number(url.port) || 6379,
      isLoopback: host === 'localhost' || host === '127.0.0.1' || host === '::1',
    };
  } catch {
    return null;
  }
}

const MONGO_VARIABLES = [
  'AUTH_MONGO_URI',
  'PROFILE_MONGO_URI',
  'SOCIAL_MONGO_URI',
  'NUTRITION_MONGO_URI',
  'AI_MONGO_URI',
];

export function getMongoEndpoints(root) {
  const configured = MONGO_VARIABLES.flatMap((name) => {
    const raw = readBackendEnvValue(root, name);
    if (!raw) return [];
    try {
      const url = new URL(raw);
      if (!['mongodb:', 'mongodb+srv:'].includes(url.protocol)) return [];
      const host = url.hostname.replace(/^\[|\]$/g, '');
      return [{ name, host, port: Number(url.port) || 27017, isLoopback: ['localhost', '127.0.0.1', '::1'].includes(host) }];
    } catch {
      return [];
    }
  });
  if (configured.length) return configured;
  return [{ name: 'default', host: '127.0.0.1', port: 27017, isLoopback: true }];
}
