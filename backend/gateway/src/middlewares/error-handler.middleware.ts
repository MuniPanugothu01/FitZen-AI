import { errorHandler, type Logger } from '@fitzen/backend-shared';

export function errorHandlerMiddleware(logger: Logger) {
  return errorHandler(logger);
}
