import { describe, expect, it } from 'vitest';
import { isValidEmail, renderTemplate, verificationLink } from './email-templates';

describe('email helpers', () => {
  it('validates addresses', () => {
    expect(isValidEmail(' admin@forgerp.local ')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
  });

  it('renders templates with substituted values', () => {
    expect(renderTemplate('password_reset', { token: 'abc' })).toEqual({
      subject: 'Reset your ForgeERP password',
      text: 'Use this token to reset your password: abc',
    });
    expect(renderTemplate('invitation', { organization: 'Northstar' }).subject).toContain('Northstar');
    expect(renderTemplate('email_verification', { link: 'https://app.test/verify-email?token=verify-abc' }).text)
      .toContain('https://app.test/verify-email?token=verify-abc');
    expect(verificationLink('verify-abc', 'https://app.test/')).toBe('https://app.test/verify-email?token=verify-abc');
    const summary = renderTemplate('report_summary', {
      report: 'stock',
      organization: 'Northstar',
      summary: '4 stock balances',
      generatedAt: '2026-12-24T00:00:00.000Z',
    });
    expect(summary.subject).toContain('stock');
    expect(summary.text).toContain('4 stock balances');
  });

  it('rejects unknown templates', () => {
    expect(() => renderTemplate('unknown', {})).toThrow(/Unknown email template/);
  });
});