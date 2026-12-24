import { describe, expect, it } from 'vitest';
import { securityHeaders } from './security-headers.middleware';

describe('security headers', () => {
  it('sets baseline headers without exposing framework details', () => {
    const headers = securityHeaders({ production: false });
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(headers['Content-Security-Policy']).toContain("default-src 'self'");
    expect(headers['X-Powered-By']).toBeUndefined();
    expect(headers['Strict-Transport-Security']).toBeUndefined();
  });

  it('adds HSTS and stricter CSP in production', () => {
    const headers = securityHeaders({ production: true });
    expect(headers['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(headers['Content-Security-Policy']).toContain('upgrade-insecure-requests');
  });
});
