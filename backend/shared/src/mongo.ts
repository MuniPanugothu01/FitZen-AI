import mongoose, { type Connection } from 'mongoose';
import type { Logger } from './logger';

export type MongoOptions = {
  uri: string;
  dbName: string;
  logger: Logger;
  appName: string;
};

/** Safe description of a Mongo URI for logs (host only, no credentials). */
export function describeMongoUri(uri: string) {
  try {
    const url = new URL(uri);
    return `${url.protocol}//${url.host}`;
  } catch {
    return 'mongodb (unparseable uri)';
  }
}

/**
 * Opens a dedicated connection to one service-owned database. Each service
 * passes its own `dbName`; models are registered on this connection only.
 */
export async function connectMongo(options: MongoOptions): Promise<Connection> {
  const { logger } = options;
  const conn = mongoose.createConnection(options.uri, {
    dbName: options.dbName,
    appName: options.appName,
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 20,
    autoIndex: true,
  });
  const target = { db: options.dbName, host: describeMongoUri(options.uri) };
  conn.on('connected', () => logger.info(target, 'mongo connected'));
  conn.on('disconnected', () => logger.warn(target, 'mongo disconnected'));
  conn.on('reconnected', () => logger.info(target, 'mongo reconnected'));
  conn.on('error', (err: Error) => logger.error({ ...target, errName: err.name }, 'mongo error'));
  await conn.asPromise();
  return conn;
}

export async function pingMongo(conn: Connection) {
  if (conn.readyState !== 1 || !conn.db) throw new Error('mongo not connected');
  await conn.db.command({ ping: 1 });
}
