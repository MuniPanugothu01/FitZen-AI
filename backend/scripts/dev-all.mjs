// Starts the whole local backend in one terminal: MongoDB/Redis (reused if
// already running), then auth-service, auth worker, profile-service,
// ai-orchestrator (API + worker), social-service, nutrition-service and the gateway. Output is prefixed per process; Ctrl+C stops everything.
import { spawn, spawnSync } from 'node:child_process';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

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

const portOpen = (port) =>
  new Promise((resolve) => {
    const socket = createConnection({ port, host: '127.0.0.1' });
    socket.once('connect', () => { socket.end(); resolve(true); });
    socket.once('error', () => resolve(false));
  });

async function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const children = [];

function run(name, script) {
  const child = spawn('npm', ['run', script], { cwd: root, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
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
if (!(await waitForPort(6379, 30_000)) || !(await waitForPort(27017, 30_000))) {
  console.error('MongoDB or Redis did not start; see [infra] output above.');
  stopAll();
}

for (const { name, script } of SERVICES) run(name, script);

const ready = await Promise.all(SERVICES.map(({ port }) => waitForPort(port, 60_000)));
if (ready.every(Boolean)) {
  console.log('\nBackend ready: gateway on http://0.0.0.0:8080 (Ctrl+C to stop all).\n');
} else {
  const failed = SERVICES.filter((_, i) => !ready[i]).map((s) => s.name);
  console.error(`\nNot listening yet: ${failed.join(', ')} — check their output above.\n`);
}
