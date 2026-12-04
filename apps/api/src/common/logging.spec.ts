import { describe, expect, it, vi } from 'vitest';
import { log, redact } from './logging';

describe('structured logging', () => {
  it('redacts secret keys recursively', () => {
    expect(redact({ password: 'x', nested: { authToken: 'y', safe: 'z' } })).toEqual({
      password: '[redacted]',
      nested: { authToken: '[redacted]', safe: 'z' },
    });
  });

  it('emits JSON with request ID and redacted context', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const entry = log('info', 'request complete', { requestId: 'r1', password: 'secret' });
    expect(entry.requestId).toBe('r1');
    expect(entry.context).toEqual({ requestId: 'r1', password: '[redacted]' });
    expect(JSON.parse(spy.mock.calls[0][0] as string).message).toBe('request complete');
    spy.mockRestore();
  });
});