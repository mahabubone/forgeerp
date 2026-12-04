import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/client';
import { loginIpAttempts } from '../../src/db/schema';
import { LoginThrottleService } from '../../src/modules/auth/login-throttle.service';
import { resetDatabase } from '../helpers';

const service = new LoginThrottleService(db);

describe('per-IP login throttling (integration)', () => {
  beforeEach(resetDatabase);

  it('throttles after the attempt limit and resets after the window', async () => {
    const ip = '192.0.2.44';
    for (let i = 0; i < 50; i += 1) await service.recordFailure(ip);
    expect(await service.isThrottled(ip)).toBe(true);

    await db.update(loginIpAttempts).set({ windowStart: new Date(Date.now() - 16 * 60 * 1000) });
    expect(await service.isThrottled(ip)).toBe(false);
  });

  it('clears attempts after a successful login', async () => {
    await service.recordFailure('192.0.2.45');
    await service.clear('192.0.2.45');
    expect(await service.isThrottled('192.0.2.45')).toBe(false);
  });
});