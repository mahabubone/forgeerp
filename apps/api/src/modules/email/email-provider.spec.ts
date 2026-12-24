import { describe, expect, it } from 'vitest';
import { redactedProvider, resolveEmailProvider, verifySmtpConnection } from './email-provider';

const base = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgres://forgerp:forgerp@localhost:5432/forgerp',
  REDIS_URL: 'redis://localhost:6379',
  WEB_ORIGIN: 'http://localhost:5173',
  PORT: '3000',
  BOOTSTRAP_ADMIN_EMAIL: 'admin@forgerp.local',
  BOOTSTRAP_ADMIN_PASSWORD: 'change-me',
};

describe('email provider configuration', () => {
  it('defaults to local mail catcher in development', () => {
    expect(resolveEmailProvider(base).provider).toBe('local');
  });

  it('requires an SMTP provider outside development', () => {
    expect(() => resolveEmailProvider({ ...base, NODE_ENV: 'staging' })).toThrow('SMTP_HOST');
    expect(() => resolveEmailProvider({ ...base, NODE_ENV: 'staging', EMAIL_PROVIDER: 'local' })).toThrow('local');
  });

  it('validates SMTP settings and hides credentials', () => {
    const provider = resolveEmailProvider({
      ...base,
      NODE_ENV: 'staging',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: '587',
      SMTP_USER: 'user@example.test',
      SMTP_PASSWORD: 'super-secret',
    });
    expect(provider.host).toBe('smtp.example.test');
    const redacted = JSON.stringify(redactedProvider(provider));
    expect(redacted).not.toContain('super-secret');
    expect(redacted).not.toContain('user@example.test');
  });

  it('rejects invalid SMTP ports', () => {
    expect(() => resolveEmailProvider({
      ...base,
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: 'bad',
    })).toThrow('SMTP_PORT');
  });

  it('defaults to simulated email in demo mode but allows explicit SMTP (Brevo) when configured', () => {
    const demo = resolveEmailProvider({ ...base, NODE_ENV: 'production', DEMO_MODE: 'true' });
    expect(demo.provider).toBe('demo');
    const smtp = resolveEmailProvider({
      ...base,
      NODE_ENV: 'production',
      DEMO_MODE: 'true',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp-relay.brevo.com',
      SMTP_PORT: '587',
      SMTP_USER: 'ca8cbf001@smtp-brevo.com',
      SMTP_FROM: 'ca8cbf001@smtp-brevo.com',
      SMTP_PASSWORD: 'secret',
    });
    expect(smtp.provider).toBe('smtp');
    expect(smtp.host).toBe('smtp-relay.brevo.com');
    expect(smtp.port).toBe(587);
    expect(smtp.secure).toBe(false);
    expect(smtp.from).toBe('ca8cbf001@smtp-brevo.com');
    expect(() =>
      resolveEmailProvider({
        ...base,
        NODE_ENV: 'production',
        DEMO_MODE: 'true',
        EMAIL_PROVIDER: 'smtp',
        SMTP_HOST: 'smtp-relay.brevo.com',
      }),
    ).toThrow('SMTP_USER and SMTP_PASSWORD');
    expect(() =>
      resolveEmailProvider({
        ...base,
        NODE_ENV: 'production',
        DEMO_MODE: 'true',
        EMAIL_PROVIDER: 'sendgrid',
      }),
    ).toThrow('EMAIL_PROVIDER');
  });
});

describe('smtp connection validation', () => {
  const smtp = resolveEmailProvider({
    ...base,
    NODE_ENV: 'staging',
    EMAIL_PROVIDER: 'smtp',
    SMTP_HOST: 'smtp.example.test',
    SMTP_PORT: '587',
    SMTP_USER: 'user@example.test',
    SMTP_PASSWORD: 'super-secret',
  });

  it('reports success with a redacted provider', async () => {
    const result = await verifySmtpConnection(smtp, async () => true);
    expect(result.ok).toBe(true);
    expect(JSON.stringify(result)).not.toContain('super-secret');
  });

  it('reports failure without leaking credentials or errors', async () => {
    const result = await verifySmtpConnection(smtp, async () => { throw new Error('secret failure'); });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('secret');
    expect(JSON.stringify(result)).not.toContain('user@example.test');
  });
});
