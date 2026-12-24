import { createServiceLogger } from '@fitzen/backend-shared';

export function createGatewayLogger(level: string) {
  return createServiceLogger('gateway', level);
}
