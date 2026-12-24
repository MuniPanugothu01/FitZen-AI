import { describe, expect, it } from 'vitest';
import { AppError } from '@fitzen/backend-shared';
import { safeUpstreamUrl } from '../src/proxy';

describe('safeUpstreamUrl', () => {
  it('keeps requests on the configured upstream origin', () => {
    const url = safeUpstreamUrl('http://127.0.0.1:4001', '/v1/auth/login', '/v1/auth/login?next=1');
    expect(url.href).toBe('http://127.0.0.1:4001/v1/auth/login?next=1');
  });

  it.each(['//evil.example/v1', '/\\evil', 'https://evil.example/v1', 'v1/auth/login'])(
    'rejects path %s',
    (path) => {
      expect(() => safeUpstreamUrl('http://127.0.0.1:4001', path, path)).toThrow(AppError);
    },
  );
});
