import { describe, expect, it } from 'vitest';
import { redactedConfig, validateConfig } from './config-validation';

const valid = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgres://forgerp:forgerp@localhost:5432/forgerp',
  REDIS_URL: 'redis://localhost:6379',
  WEB_ORIGIN: 'http://localhost:5173',
  PORT: '3000',
  BOOTSTRAP_ADMIN_EMAIL: 'admin@forgerp.local',
  BOOTSTRAP_ADMIN_PASSWORD: 'change-me',
};

describe('config validation', () => {
  it('accepts a valid development config', () => {
    expect(validateConfig(valid).port).toBe(3000);
  });

  it('rejects invalid values and default production password', () => {
    expect(() => validateConfig({ ...valid, PORT: 'bad' })).toThrow('PORT');
    expect(() => validateConfig({ ...valid, DATABASE_URL: 'mysql://x' })).toThrow('DATABASE_URL');
    expect(() => validateConfig({ ...valid, NODE_ENV: 'production' })).toThrow('BOOTSTRAP_ADMIN_PASSWORD');
  });

  it('redacts secrets in diagnostics', () => {
    const output = JSON.stringify(redactedConfig(validateConfig(valid)));
    expect(output).not.toContain('change-me');
    expect(output).not.toContain('forgerp:forgerp');
    expect(output).not.toContain('local-demo-webhook-signing-secret');
  });

  it('defaults to mock-only demo mode and hides Swagger in production unless enabled', () => {
    const dev = validateConfig(valid);
    expect(dev.demoMode).toBe(false);
    expect(dev.swaggerEnabled).toBe(true);
    expect(dev.trustProxy).toBe(false);

    const prod = validateConfig({
      ...valid,
      NODE_ENV: 'production',
      BOOTSTRAP_ADMIN_PASSWORD: 'strong-local-secret',
      DEMO_MODE: 'true',
      WEB_ORIGIN: 'https://demo.example.test',
      WEBHOOK_SIGNING_SECRET: 'demo-webhook-signing-secret-123',
    });
    expect(prod.demoMode).toBe(true);
    expect(prod.swaggerEnabled).toBe(false);
  });

  it('fails closed on missing production origin, demo mode, or webhook secret', () => {
    const prod = {
      ...valid,
      NODE_ENV: 'production',
      BOOTSTRAP_ADMIN_PASSWORD: 'strong-local-secret',
    };
    expect(() => validateConfig(prod)).toThrow('DEMO_MODE');
    expect(() => validateConfig({ ...prod, DEMO_MODE: 'true' })).toThrow('WEB_ORIGIN');
    expect(() =>
      validateConfig({ ...prod, DEMO_MODE: 'true', WEB_ORIGIN: 'https://demo.example.test' }),
    ).toThrow('WEBHOOK_SIGNING_SECRET');
  });

  it('rejects explicit real-provider configuration in demo mode', () => {
    expect(() =>
      validateConfig({
        ...valid,
        DEMO_MODE: 'true',
        PAYMENT_PROVIDER: 'stripe',
      }),
    ).toThrow('real payment provider');
    expect(() =>
      validateConfig({
        ...valid,
        DEMO_MODE: 'true',
        SMS_PROVIDER: 'twilio',
      }),
    ).toThrow('real SMS provider');
  });

  it('allows the ESS cloud simulators and external TLS Redis in production demo', () => {
    const config = validateConfig({
      ...valid,
      NODE_ENV: 'production',
      BOOTSTRAP_ADMIN_PASSWORD: 'strong-local-secret',
      DEMO_MODE: 'true',
      WEB_ORIGIN: 'https://forgerp-demo.netlify.app',
      WEBHOOK_SIGNING_SECRET: 'demo-webhook-signing-secret-123',
      PAYMENT_PROVIDER: 'paystation_sim',
      SMS_PROVIDER: 'gotisms_sim',
      REDIS_URL: 'rediss://default:secret@redis.example.test:6379',
      WORKER_ENABLED: 'true',
      WORKER_EMBEDDED: 'true',
      TRUST_PROXY_HOPS: '2',
      IN_PROCESS_MAINTENANCE: 'true',
    });
    expect(config.paymentProvider).toBe('paystation_sim');
    expect(config.smsProvider).toBe('gotisms_sim');
    expect(config.workerEmbedded).toBe(true);
    expect(config.trustProxyHops).toBe(2);
    expect(config.inProcessMaintenance).toBe(true);
  });

  it('supports disabling the worker without Redis and requires Redis when enabled in production', () => {
    const noRedis = validateConfig({ ...valid, WORKER_ENABLED: 'false', IN_PROCESS_MAINTENANCE: 'true' });
    expect(noRedis.workerEnabled).toBe(false);
    expect(noRedis.inProcessMaintenance).toBe(true);
    const { REDIS_URL: _ignoredRedis, ...withoutRedis } = valid;
    void _ignoredRedis;
    expect(() =>
      validateConfig({
        ...withoutRedis,
        NODE_ENV: 'production',
        BOOTSTRAP_ADMIN_PASSWORD: 'strong-local-secret',
        DEMO_MODE: 'true',
        WEB_ORIGIN: 'https://forgerp-demo.netlify.app',
        WEBHOOK_SIGNING_SECRET: 'demo-webhook-signing-secret-123',
      }),
    ).toThrow('REDIS_URL');
    expect(() =>
      validateConfig({ ...valid, WORKER_ENABLED: 'false', WORKER_EMBEDDED: 'true' }),
    ).toThrow('WORKER_EMBEDDED');
    expect(() => validateConfig({ ...valid, TRUST_PROXY_HOPS: '9' })).toThrow('TRUST_PROXY_HOPS');
  });

  it('recognizes explicit demo SMTP mode remains valid while default is simulated', () => {
    expect(
      validateConfig({
        ...valid,
        NODE_ENV: 'production',
        BOOTSTRAP_ADMIN_PASSWORD: 'strong-local-secret',
        DEMO_MODE: 'true',
        WEB_ORIGIN: 'https://forgerp-demo.netlify.app',
        WEBHOOK_SIGNING_SECRET: 'demo-webhook-signing-secret-123',
        EMAIL_PROVIDER: 'smtp',
      }).demoMode,
    ).toBe(true);
  });
});