/**
 * Vitest global setup: isolated infrastructure for every test run.
 * MongoDB: a throwaway mongodb-memory-server instance (never the dev database).
 * Redis: in-process store inside createRedis when NODE_ENV=test.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
/// <reference path="./context.d.ts" />
import type { TestProject } from 'vitest/node';

let mongo: MongoMemoryServer | undefined;

export async function setup(project: TestProject) {
  mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  project.provide('mongoUri', mongo.getUri());
}

export async function teardown() {
  await mongo?.stop();
}
