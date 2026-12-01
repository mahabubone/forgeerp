import { describe, expect, it } from 'vitest';
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from './crypto';

describe('password hashing', () => {
  it('verifies a correct password', async () => {
    const stored = await hashPassword('correct horse battery staple');
    await expect(verifyPassword('correct horse battery staple', stored)).resolves.toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const stored = await hashPassword('first-password');
    await expect(verifyPassword('second-password', stored)).resolves.toBe(false);
  });

  it('produces different hashes for the same password', async () => {
    const first = await hashPassword('same-password');
    const second = await hashPassword('same-password');
    expect(first).not.toBe(second);
  });
});

describe('session tokens', () => {
  it('generates unique tokens', () => {
    expect(generateSessionToken()).not.toBe(generateSessionToken());
  });

  it('hashes a token deterministically without returning it', () => {
    const token = generateSessionToken();
    const digest = hashToken(token);
    expect(digest).toBe(hashToken(token));
    expect(digest).not.toContain(token);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
  });
});
