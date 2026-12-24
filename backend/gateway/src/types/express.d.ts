import type { RequestContext } from '@fitzen/backend-shared';

declare global {
  namespace Express {
    interface Locals {
      ctx?: RequestContext;
      upstream?: string;
      errorCode?: string;
    }
  }
}

export {};
