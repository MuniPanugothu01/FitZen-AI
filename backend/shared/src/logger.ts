import { pino, type DestinationStream, type Logger } from 'pino';

/**
 * Paths that must never reach logs: credentials, OTPs, tokens and health data.
 * Services should still avoid passing request bodies to the logger at all.
 */
export const REDACT_PATHS = [
  'password',
  'newPassword',
  'passwordHash',
  'code',
  'otp',
  'token',
  'accessToken',
  'refreshToken',
  'resetToken',
  'authorization',
  'cookie',
  'healthConditions',
  'injuries',
  'health',
  'email',
  '*.password',
  '*.newPassword',
  '*.passwordHash',
  '*.code',
  '*.otp',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.resetToken',
  '*.authorization',
  '*.cookie',
  '*.healthConditions',
  '*.injuries',
  '*.health',
  '*.email',
  'headers.authorization',
  'headers.cookie',
  'headers["x-internal-auth"]',
];

export type { Logger };

export function createLogger(service: string, level = 'info', destination?: DestinationStream): Logger {
  const options = {
    name: service,
    level,
    base: { service },
    redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    timestamp: pino.stdTimeFunctions.isoTime,
  };
  return destination ? pino(options, destination) : pino(options);
}
