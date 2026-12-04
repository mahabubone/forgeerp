import { describe, expect, it } from 'vitest';
import { isExpired, isStrongPassword } from './password-policy';

describe('password policy helpers', () => {
  it('accepts strong passwords and rejects weak ones', () => {
    expect(isStrongPassword('Str0ng!Passphrase')).toBe(true);
    expect(isStrongPassword('short')).toBe(false);
    expect(isStrongPassword('alllowercaseletters')).toBe(false);
  });

  it('detects expired tokens', () => {
    expect(isExpired(new Date('2026-11-01'), new Date('2026-12-02'))).toBe(true);
    expect(isExpired(new Date('2027-01-01'), new Date('2026-12-02'))).toBe(false);
  });
});