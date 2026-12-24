import type { Express, RequestHandler } from 'express';
import { applySecurity, INTERNAL_AUTH_HEADER, SERVICE_AUTH_HEADER } from '@fitzen/backend-shared';
import type { GatewayConfig } from '../config';

export function applyGatewaySecurity(app: Express, config: GatewayConfig, largeBodyPaths: string[]) {
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '100kb', largeBodyPaths });
}

export const stripSpoofableHeaders: RequestHandler = (req, _res, next) => {
  for (const name of Object.keys(req.headers)) {
    if (
      name.startsWith('x-internal-') ||
      name === INTERNAL_AUTH_HEADER ||
      name === SERVICE_AUTH_HEADER ||
      name === 'x-user-id' ||
      name === 'x-session-id'
    ) {
      delete req.headers[name];
    }
  }
  next();
};
