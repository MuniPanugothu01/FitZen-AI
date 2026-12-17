import dns from 'node:dns';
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

let srvDnsReady: Promise<void> | undefined;

/**
 * Node on this Windows setup talks to a local DNS proxy at 127.0.0.1 that
 * refuses SRV lookups, while the OS resolver succeeds. Atlas `mongodb+srv://`
 * needs those SRV records, so fall back to public DNS when the default fails.
 */
async function ensureMongoSrvDns(uri: string) {
  if (!uri.startsWith('mongodb+srv://')) return;
  srvDnsReady ??= (async () => {
    const host = new URL(uri).hostname;
    const name = `_mongodb._tcp.${host}`;
    try {
      await dns.promises.resolveSrv(name);
    } catch {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await dns.promises.resolveSrv(name);
    }
  })();
  await srvDnsReady;
}

/**
 * Opens a dedicated connection to one service-owned database. Each service
 * passes its own `dbName`; models are registered on this connection only.
 */
export async function connectMongo(options: MongoOptions): Promise<Connection> {
  const { logger } = options;
  await ensureMongoSrvDns(options.uri);
  const conn = mongoose.createConnection(options.uri, {
    dbName: options.dbName,
    appName: options.appName,
    serverSelectionTimeoutMS: options.uri.startsWith('mongodb+srv://') ? 15_000 : 8_000,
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
