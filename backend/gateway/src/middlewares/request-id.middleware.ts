import { requestContext } from '@fitzen/backend-shared';

export const requestIdMiddleware = requestContext({ trustIncomingIds: false });
