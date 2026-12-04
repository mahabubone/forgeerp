import { describe, expect, it } from 'vitest';
import { generateMfaSecret, generateRecoveryCodes, totp, verifyTotp } from './mfa-math';

describe('MFA helpers', () => {
  it('generates and verifies a TOTP code', () => {
    const secret = generateMfaSecret();
    const now = Date.now();
    const code = totp(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code, now)).toBe(true);
    expect(verifyTotp(secret, '000000', now)).toBe(false);
  });

  it('generates unique recovery codes', () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
  });
});