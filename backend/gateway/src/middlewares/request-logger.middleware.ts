import { requestLogger, type Logger } from '@fitzen/backend-shared';

export function requestLoggerMiddleware(logger: Logger) {
  return requestLogger(logger);
}
