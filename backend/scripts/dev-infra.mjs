// Local infrastructure without Docker (Windows-friendly):
//  - MongoDB on 127.0.0.1:27017 via mongodb-memory-server's mongod binary,
//    with a persistent data directory (backend/.data/mongo).
//  - Redis on 127.0.0.1:6379 from backend/.tools/redis/redis-server(.exe),
//    AOF persistence in backend/.data/redis.
// Ctrl+C stops both. When Docker is available, prefer `docker compose up mongo redis`.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getMongoEndpoints, getRedisEndpoint, readBackendEnvValue } from './dev-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, '.data');
const mongoEndpoints = getMongoEndpoints(root);
const localMongoEndpoints = mongoEndpoints.filter((endpoint) => endpoint.isLoopback);
const nodeEnv = readBackendEnvValue(root, 'NODE_ENV') || 'development';
const redisEndpoint = getRedisEndpoint(root) ?? (nodeEnv !== 'production'
  ? { host: '127.0.0.1', port: 6379, isLoopback: true }
  : null);
const REDIS_HOST = redisEndpoint?.host ?? '127.0.0.1';
const REDIS_PORT = redisEndpoint?.port ?? 6379;

const portInUse = (port, host = '127.0.0.1') =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host });
    socket.once('connect', () => { socket.end(); resolve(true); });
    socket.once('error', () => resolve(false));
  });

let mongo;
let redis;

async function startMongo() {
  if (localMongoEndpoints.length === 0) {
    const hosts = [...new Set(mongoEndpoints.map(({ host }) => host))];
    console.log(`[mongo] Using configured remote MongoDB endpoint${hosts.length === 1 ? '' : 's'}: ${hosts.join(', ')}. Local MongoDB will not be started; service logs will confirm successful connections.`);
    return;
  }
  const endpoint = localMongoEndpoints[0];
  if (await portInUse(endpoint.port, endpoint.host)) {
    console.log(`[mongo] Local MongoDB is reachable at ${endpoint.host}:${endpoint.port}; services will connect using their configured URIs.`);
    return;
  }
  if (endpoint.port !== 27017 || endpoint.host !== '127.0.0.1') {
    console.warn(`[mongo] Configured local MongoDB endpoint ${endpoint.host}:${endpoint.port} is unavailable. Skipping automatic local MongoDB startup.`);
    return;
  }
  const dbPath = join(dataDir, 'mongo');
  mkdirSync(dbPath, { recursive: true });
  mongo = await MongoMemoryServer.create({
    instance: { port: endpoint.port, ip: endpoint.host, dbPath, storageEngine: 'wiredTiger' },
  });
  console.log(`[mongo] Local MongoDB started at ${endpoint.host}:${endpoint.port} (data: ${dbPath}).`);
}

async function startRedis() {
  if (!redisEndpoint && nodeEnv === 'production') {
    console.warn('[redis] REDIS_URL is missing. Upstash REST credentials do not provide the TCP connection BullMQ requires; continuing without Redis. Set REDIS_URL to the Upstash rediss:// endpoint.');
    return false;
  }
  if (!redisEndpoint) {
    console.warn('[redis] REDIS_URL is not configured; no Redis server will be started. Redis-backed features will be unavailable.');
    return false;
  }
  if (redisEndpoint && !redisEndpoint.isLoopback) {
    if (await portInUse(REDIS_PORT, REDIS_HOST)) {
      console.log(`[redis] configured external Redis is reachable at ${REDIS_HOST}:${REDIS_PORT}; not starting a local server.`);
      return true;
    }
    console.warn(`[redis] configured external Redis is not reachable at ${REDIS_HOST}:${REDIS_PORT}; continuing without Redis.`);
    return false;
  }
  if (await portInUse(REDIS_PORT, REDIS_HOST)) {
    console.log(`[redis] ${REDIS_HOST}:${REDIS_PORT} already in use; assuming Redis is running.`);
    return true;
  }
  const binary = join(root, '.tools', 'redis', process.platform === 'win32' ? 'redis-server.exe' : 'redis-server');
  if (!existsSync(binary)) {
    console.warn(`[redis] ${binary} not found; continuing without local Redis. Redis-backed features remain unavailable until REDIS_URL is reachable.`);
    return false;
  }
  const dir = join(dataDir, 'redis');
  mkdirSync(dir, { recursive: true });
  redis = spawn(
    binary,
    ['--port', String(REDIS_PORT), '--bind', REDIS_HOST, '--dir', dir, '--appendonly', 'yes', '--save', '60 1'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  redis.stdout.on('data', (chunk) => {
    const text = chunk.toString();
    if (text.includes('Ready to accept connections')) console.log(`[redis] ready at redis://127.0.0.1:${REDIS_PORT} (data: ${dir})`);
  });
  redis.stderr.on('data', (chunk) => process.stderr.write(`[redis] ${chunk}`));
  redis.on('exit', (code) => console.log(`[redis] exited (${code})`));
  return true;
}

async function stop() {
  console.log('\nStopping local infrastructure...');
  redis?.kill();
  if (mongo) await mongo.stop({ doCleanup: false, force: false });
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

await startMongo();
const redisStarted = await startRedis();
console.log(`${redisStarted ? 'Infrastructure startup complete' : 'Redis is unavailable; backend processes may still start in degraded mode'}. Press Ctrl+C to stop.`);
