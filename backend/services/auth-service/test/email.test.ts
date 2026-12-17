import { describe, expect, it } from 'vitest';
import {
  PermanentEmailError,
  SmtpAdapter,
  TestDomainRoutingAdapter,
  isReservedTestAddress,
  verificationEmail,
  type EmailAdapter,
  type SmtpTransport,
} from '../src/email';
import { loadConfig } from '../src/config';

const message = verificationEmail('user@example.com', '1234', 10);

const transport = (impl: SmtpTransport['sendMail']): SmtpTransport => ({ sendMail: impl });

describe('SmtpAdapter', () => {
  it('reports delivered only when the server accepts the recipient', async () => {
    const sent: unknown[] = [];
    const adapter = new SmtpAdapter(
      transport(async (mail) => {
        sent.push(mail);
        return { accepted: [mail.to], rejected: [] };
      }),
      'FitZen AI <no-reply@example.com>',
    );
    await expect(adapter.send(message)).resolves.toEqual({ adapter: 'smtp', delivered: true });
    expect(sent).toEqual([
      { from: 'FitZen AI <no-reply@example.com>', to: 'user@example.com', subject: message.subject, text: message.text },
    ]);
  });

  it('treats a rejected recipient and 5xx replies as permanent', async () => {
    const rejected = new SmtpAdapter(transport(async () => ({ accepted: [], rejected: ['user@example.com'] })), 'x@example.com');
    await expect(rejected.send(message)).rejects.toBeInstanceOf(PermanentEmailError);

    const bounced = new SmtpAdapter(
      transport(async () => {
        throw Object.assign(new Error('550 mailbox user@example.com unavailable'), { responseCode: 550 });
      }),
      'x@example.com',
    );
    await expect(bounced.send(message)).rejects.toBeInstanceOf(PermanentEmailError);
  });

  it('retries network, 4xx and auth failures without leaking provider text', async () => {
    for (const err of [
      Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' }),
      Object.assign(new Error('451 try later'), { responseCode: 451 }),
      Object.assign(new Error('535 bad credentials for user@example.com'), { responseCode: 535, code: 'EAUTH' }),
    ]) {
      const adapter = new SmtpAdapter(transport(async () => { throw err; }), 'x@example.com');
      const failure = await adapter.send(message).catch((e: Error) => e);
      expect(failure).not.toBeInstanceOf(PermanentEmailError);
      expect((failure as Error).message).not.toContain('user@example.com');
    }
  });
});

describe('TestDomainRoutingAdapter', () => {
  it('sends reserved test domains to the dev mailbox and real addresses to the provider', async () => {
    const calls: string[] = [];
    const fake = (name: string): EmailAdapter => ({
      name,
      send: async (m) => {
        calls.push(`${name}:${m.to}`);
        return { adapter: name, delivered: name === 'smtp' };
      },
    });
    const adapter = new TestDomainRoutingAdapter(fake('smtp'), fake('dev-mailbox'));
    await adapter.send(verificationEmail('a@example.com', '1234', 10));
    await adapter.send(verificationEmail('b@qa.test', '1234', 10));
    await adapter.send(verificationEmail('c@gmail.com', '1234', 10));
    expect(calls).toEqual(['dev-mailbox:a@example.com', 'dev-mailbox:b@qa.test', 'smtp:c@gmail.com']);
    expect(isReservedTestAddress('someone@example.company.com')).toBe(false);
  });
});

describe('email config', () => {
  it('requires SMTP settings when EMAIL_PROVIDER=smtp', () => {
    const base = {
      AUTH_MONGO_URI: 'mongodb://127.0.0.1:27017',
      UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: 'test-upstash-token',
      JWT_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nx\n-----END PRIVATE KEY-----',
      JWT_PUBLIC_KEY: '-----BEGIN PUBLIC KEY-----\nx\n-----END PUBLIC KEY-----',
      INTERNAL_AUTH_SECRET: 'a'.repeat(48),
      OTP_HASH_SECRET: 'b'.repeat(48),
      CORS_ORIGINS: 'http://localhost:8081',
    };
    expect(() => loadConfig({ ...base, EMAIL_PROVIDER: 'smtp' })).toThrow(/SMTP_HOST/);
    const config = loadConfig({
      ...base,
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_USER: 'u',
      SMTP_PASS: 'p',
      EMAIL_FROM: 'FitZen <no-reply@example.com>',
    });
    expect(config.SMTP_PORT).toBe(587);
  });
});
