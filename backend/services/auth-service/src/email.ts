import type { AuthModels } from './models';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  kind: 'verification_code' | 'password_reset_code' | 'account_exists';
};

/** `delivered` is only true when a real provider confirmed acceptance. */
export type DeliveryResult = { adapter: string; delivered: boolean };

export class PermanentEmailError extends Error {
  name = 'PermanentEmailError';
}

export interface EmailAdapter {
  readonly name: string;
  send(message: EmailMessage): Promise<DeliveryResult>;
}

/**
 * Development-only adapter: stores the message in the `dev_mailbox`
 * collection (1 hour TTL) so a developer can read it. Nothing is sent and the
 * result says so.
 */
export class DevMailboxAdapter implements EmailAdapter {
  readonly name = 'dev-mailbox';
  constructor(private readonly models: AuthModels) {}

  async send(message: EmailMessage): Promise<DeliveryResult> {
    await this.models.DevMail.create(message);
    return { adapter: this.name, delivered: false };
  }
}

/** RFC 2606 / 6761 names that can never receive mail. */
export function isReservedTestAddress(email: string): boolean {
  const domain = email.split('@').pop()?.toLowerCase() ?? '';
  return (
    ['example.com', 'example.net', 'example.org'].includes(domain) ||
    /\.(test|invalid|example|localhost)$/.test(domain)
  );
}

/**
 * Development-only: mail to reserved test domains goes to the dev mailbox
 * (it is undeliverable anyway); everything else uses the real provider.
 */
export class TestDomainRoutingAdapter implements EmailAdapter {
  readonly name: string;
  constructor(
    private readonly real: EmailAdapter,
    private readonly devMailbox: EmailAdapter,
  ) {
    this.name = `${real.name}+dev-mailbox`;
  }

  send(message: EmailMessage): Promise<DeliveryResult> {
    return isReservedTestAddress(message.to) ? this.devMailbox.send(message) : this.real.send(message);
  }
}

/** Minimal transport surface so tests can inject a fake. */
export type SmtpTransport = {
  sendMail(mail: { from: string; to: string; subject: string; text: string }): Promise<{
    accepted?: unknown[];
    rejected?: unknown[];
  }>;
  verify?(): Promise<unknown>;
};

export type SmtpOptions = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
};

/**
 * Sends through any SMTP server (Gmail app password, Brevo, Mailtrap, SES
 * SMTP...). 5xx replies other than auth failures are permanent; network
 * errors, 4xx replies and auth failures are retried by the queue.
 */
export class SmtpAdapter implements EmailAdapter {
  readonly name = 'smtp';

  constructor(
    private readonly transport: SmtpTransport,
    private readonly from: string,
  ) {}

  static async create(options: SmtpOptions): Promise<SmtpAdapter> {
    const nodemailer = await import('nodemailer');
    const transport = nodemailer.createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      requireTLS: !options.secure,
      auth: { user: options.user, pass: options.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    return new SmtpAdapter(transport as unknown as SmtpTransport, options.from);
  }

  /** Checks the connection and credentials at startup. */
  async verify(): Promise<void> {
    await this.transport.verify?.();
  }

  async send(message: EmailMessage): Promise<DeliveryResult> {
    try {
      const info = await this.transport.sendMail({
        from: this.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
      if (info.rejected && info.rejected.length > 0) {
        throw new PermanentEmailError('Recipient rejected by SMTP server');
      }
      return { adapter: this.name, delivered: (info.accepted?.length ?? 0) > 0 };
    } catch (err) {
      if (err instanceof PermanentEmailError) throw err;
      const { responseCode, code } = err as { responseCode?: number; code?: string };
      if (code !== 'EAUTH' && typeof responseCode === 'number' && responseCode >= 500 && responseCode !== 535) {
        throw new PermanentEmailError(`SMTP rejected the message (${responseCode})`);
      }
      // Never include the provider's message: it can echo the address.
      throw new Error(`SMTP send failed (${code ?? responseCode ?? 'unknown'})`);
    }
  }
}

export function verificationEmail(to: string, code: string, ttlMin: number): EmailMessage {
  return {
    to,
    kind: 'verification_code',
    subject: 'Your FitZen AI verification code',
    text: `Your FitZen AI verification code is ${code}. It expires in ${ttlMin} minutes. If you did not create an account, you can ignore this email.`,
  };
}

export function passwordResetEmail(to: string, code: string, ttlMin: number): EmailMessage {
  return {
    to,
    kind: 'password_reset_code',
    subject: 'Reset your FitZen AI password',
    text: `Your FitZen AI password reset code is ${code}. It expires in ${ttlMin} minutes. If you did not ask to reset your password, you can ignore this email.`,
  };
}

export function accountExistsEmail(to: string): EmailMessage {
  return {
    to,
    kind: 'account_exists',
    subject: 'Someone tried to sign up with your email',
    text: 'Someone tried to create a FitZen AI account with this email address, but you already have one. If this was you, sign in or reset your password. If not, you can ignore this email.',
  };
}
