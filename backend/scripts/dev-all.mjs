// Starts the whole backend in one terminal: MongoDB (required), optional
// Redis, then auth-service, auth worker, profile-service,
// ai-orchestrator (API + worker), social-service, nutrition-service and the gateway. Output is prefixed per process; Ctrl+C stops everything.
import { spawn, spawnSync } from 'node:child_process';
import { createConnection } from 'node:net';
import { getMongoEndpoints, getRedisEndpoint, readBackendEnvValue } from './dev-env.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nodeEnv = readBackendEnvValue(root, 'NODE_ENV') || 'development';
const redisEndpoint = getRedisEndpoint(root) ?? (nodeEnv !== 'production'
  ? { host: '127.0.0.1', port: 6379, isLoopback: true }
  : null);
const mongoEndpoints = getMongoEndpoints(root);
const localMongoEndpoints = mongoEndpoints.filter((endpoint) => endpoint.isLoopback);
const envFileRedisUrl = readBackendEnvValue(root, 'REDIS_URL');
const childEnv = { ...process.env };
if (!envFileRedisUrl && !process.env.REDIS_URL && nodeEnv !== 'production') {
  childEnv.REDIS_URL = 'redis://127.0.0.1:6379';
  console.warn('[infra] REDIS_URL is unset; using redis://127.0.0.1:6379 for development startup.');
}

const SERVICES = [
  { name: 'auth', script: 'dev:auth', port: 4001 },
  { name: 'worker', script: 'dev:auth-worker', port: 4011 },
  { name: 'profile', script: 'dev:profile', port: 4002 },
  { name: 'ai', script: 'dev:ai', port: 4003 },
  { name: 'ai-worker', script: 'dev:ai-worker', port: 4013 },
  { name: 'social', script: 'dev:social', port: 4004 },
  { name: 'nutrition', script: 'dev:nutrition', port: 4005 },
  { name: 'gateway', script: 'dev:gateway', port: 8080 },
];

const portOpen = (port, host = '127.0.0.1') =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host });
    socket.once('connect', () => { socket.end(); resolve(true); });
    socket.once('error', () => resolve(false));
  });

async function waitForPort(port, timeoutMs, host = '127.0.0.1') {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portOpen(port, host)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const children = [];

function run(name, script) {
  const child = spawn('npm', ['run', script], { cwd: root, env: childEnv, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = `[${name}]`.padEnd(12);
  const pipe = (stream, out) => {
    let buffer = '';
    stream.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const line of lines) if (line.trim()) out.write(`${prefix} ${line}\n`);
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => console.log(`${prefix} exited (${code})`));
  children.push(child);
  return child;
}

function stopAll() {
  console.log('\nStopping backend...');
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
  process.exit(0);
}

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

const busy = [];
for (const { name, port } of SERVICES) if (await portOpen(port)) busy.push(`${name} (${port})`);
if (busy.length > 0) {
  console.error(`Already in use: ${busy.join(', ')}. Stop the other backend terminals first.`);
  process.exit(1);
}

run('infra', 'infra:local');
if (localMongoEndpoints.length > 0) {
  const endpoint = localMongoEndpoints[0];
  if (!(await waitForPort(endpoint.port, 30_000, endpoint.host))) {
    console.warn(`[mongo] ${endpoint.host}:${endpoint.port} is not reachable yet. Services will attempt their configured MongoDB connection and report any connection errors.`);
  }
} else {
  const hosts = [...new Set(mongoEndpoints.map(({ host }) => host))];
  console.log(`[mongo] Configured remote database${hosts.length === 1 ? '' : 's'}: ${hosts.join(', ')}. Starting services; each will report “mongo connected” after Atlas accepts its connection.`);
}

const redisReady = redisEndpoint
  ? await waitForPort(redisEndpoint.port, 5_000, redisEndpoint.host)
  : false;
if (!redisReady) {
  const target = redisEndpoint ? `${redisEndpoint.host}:${redisEndpoint.port}` : 'the configured Redis URL';
  console.warn(`Redis is not reachable at ${target}; continuing startup. Redis-backed rate limits, session revocation and queue jobs will be unavailable until Redis reconnects.`);
}

for (const { name, script } of SERVICES) run(name, script);

const listening = await Promise.all(SERVICES.map(({ port }) => waitForPort(port, 60_000)));
if (listening.every(Boolean)) {
  console.log(`\nBackend processes listening: gateway on http://0.0.0.0:8080${redisReady ? '' : ' (degraded: Redis unavailable)'}. Check the service lines above for “mongo connected”; those appear only after a successful MongoDB connection. (Ctrl+C to stop all)\n`);
} else {
  const failed = SERVICES.filter((_, i) => !listening[i]).map((s) => s.name);
  console.error(`\nNot listening yet: ${failed.join(', ')} — check their output above.\n`);
}
