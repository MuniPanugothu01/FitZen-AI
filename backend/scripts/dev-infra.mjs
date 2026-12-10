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

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, '.data');
const MONGO_PORT = 27017;
const REDIS_PORT = 6379;

const portInUse = (port) =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => { socket.end(); resolve(true); });
    socket.once('error', () => resolve(false));
  });

let mongo;
let redis;

async function startMongo() {
  if (await portInUse(MONGO_PORT)) {
    console.log(`[mongo] port ${MONGO_PORT} already in use; assuming MongoDB is running.`);
    return;
  }
  const dbPath = join(dataDir, 'mongo');
  mkdirSync(dbPath, { recursive: true });
  mongo = await MongoMemoryServer.create({
    instance: { port: MONGO_PORT, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' },
  });
  console.log(`[mongo] ready at ${mongo.getUri()} (data: ${dbPath})`);
}

async function startRedis() {
  if (await portInUse(REDIS_PORT)) {
    console.log(`[redis] port ${REDIS_PORT} already in use; assuming Redis is running.`);
    return;
  }
  const binary = join(root, '.tools', 'redis', process.platform === 'win32' ? 'redis-server.exe' : 'redis-server');
  if (!existsSync(binary)) {
    console.error(`[redis] ${binary} not found. See infrastructure/docker/README.md ("Local without Docker").`);
    process.exitCode = 1;
    return;
  }
  const dir = join(dataDir, 'redis');
  mkdirSync(dir, { recursive: true });
  redis = spawn(
    binary,
    ['--port', String(REDIS_PORT), '--bind', '127.0.0.1', '--dir', dir, '--appendonly', 'yes', '--save', '60 1'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  redis.stdout.on('data', (chunk) => {
    const text = chunk.toString();
    if (text.includes('Ready to accept connections')) console.log(`[redis] ready at redis://127.0.0.1:${REDIS_PORT} (data: ${dir})`);
  });
  redis.stderr.on('data', (chunk) => process.stderr.write(`[redis] ${chunk}`));
  redis.on('exit', (code) => console.log(`[redis] exited (${code})`));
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
await startRedis();
console.log('Local infrastructure running. Press Ctrl+C to stop.');
