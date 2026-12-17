// Local MongoDB without Docker (Windows-friendly) when URIs still point at loopback.
// Redis is Upstash REST; nothing local is started for it.
import { mkdirSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getMongoEndpoints, getUpstashHost } from './dev-env.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, '.data');
const mongoEndpoints = getMongoEndpoints(root);
const localMongoEndpoints = mongoEndpoints.filter((endpoint) => endpoint.isLoopback);

const portInUse = (port, host = '127.0.0.1') =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host });
    socket.once('connect', () => {
      socket.end();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

let mongo;

async function startMongo() {
  if (localMongoEndpoints.length === 0) {
    const hosts = [...new Set(mongoEndpoints.map(({ host }) => host))];
    console.log(`[mongo] Using configured remote MongoDB endpoint${hosts.length === 1 ? '' : 's'}: ${hosts.join(', ')}. Local MongoDB will not be started.`);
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

async function stop() {
  console.log('\nStopping local infrastructure...');
  if (mongo) await mongo.stop({ doCleanup: false, force: false });
  process.exit(0);
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);

await startMongo();
const upstash = getUpstashHost(root);
console.log(upstash ? `[upstash] Redis REST: ${upstash}` : '[upstash] UPSTASH_REDIS_REST_URL is missing.');
console.log('Infrastructure startup complete. Press Ctrl+C to stop.');
