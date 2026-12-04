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
  });
});