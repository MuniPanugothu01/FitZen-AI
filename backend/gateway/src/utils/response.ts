import type { Response } from 'express';
import { getContext } from '@fitzen/backend-shared';

export function sendError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({
    error: { code, message, requestId: getContext(res)?.requestId },
  });
}
