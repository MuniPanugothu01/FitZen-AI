/**
 * Vitest global setup: isolated infrastructure for every test run.
 *  - MongoDB: a throwaway mongodb-memory-server instance (never the dev database).
 *  - Redis: REDIS_TEST_URL if set, otherwise a private redis-server process on a
 *    free port, started from backend/.tools/redis with persistence disabled.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
/// <reference path="./context.d.ts" />
import type { TestProject } from 'vitest/node';

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0));
    });
  });
}

async function startRedis(): Promise<{ url: string; proc?: ChildProcess }> {
  if (process.env.REDIS_TEST_URL) return { url: process.env.REDIS_TEST_URL };
  const binary = join(backendRoot, '.tools', 'redis', process.platform === 'win32' ? 'redis-server.exe' : 'redis-server');
  if (!existsSync(binary)) {
    throw new Error(`Tests need Redis: set REDIS_TEST_URL or place redis-server at ${binary}`);
  }
  const port = await freePort();
  const proc = spawn(binary, ['--port', String(port), '--bind', '127.0.0.1', '--save', '', '--appendonly', 'no'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('redis-server did not start')), 10_000);
    proc.stdout?.on('data', (chunk: Buffer) => {
      if (chunk.toString().includes('Ready to accept connections')) {
        clearTimeout(timer);
        resolve();
      }
    });
    proc.once('exit', (code) => reject(new Error(`redis-server exited (${code})`)));
  });
  return { url: `redis://127.0.0.1:${port}`, proc };
}

let mongo: MongoMemoryServer | undefined;
let redisProc: ChildProcess | undefined;

export async function setup(project: TestProject) {
  mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  const redis = await startRedis();
  redisProc = redis.proc;
  project.provide('mongoUri', mongo.getUri());
  project.provide('redisUrl', redis.url);
}

export async function teardown() {
  redisProc?.kill();
  await mongo?.stop();
}
