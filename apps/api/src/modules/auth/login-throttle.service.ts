import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { loginIpAttempts } from '../../db/schema';
import { shouldThrottleIp } from '../../common/transport-security';

@Injectable()
export class LoginThrottleService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async isThrottled(ipHash: string) {
    const [row] = await this.db.select().from(loginIpAttempts).where(eq(loginIpAttempts.ipHash, ipHash)).limit(1);
    return shouldThrottleIp(row?.attempts ?? 0, row?.windowStart ?? null);
  }

  async recordFailure(ipHash: string) {
    const [row] = await this.db.select().from(loginIpAttempts).where(eq(loginIpAttempts.ipHash, ipHash)).limit(1);
    if (!row || Date.now() - row.windowStart.getTime() > 15 * 60 * 1000) {
      await this.db
        .insert(loginIpAttempts)
        .values({ ipHash, attempts: 1, windowStart: new Date() })
        .onConflictDoUpdate({
          target: loginIpAttempts.ipHash,
          set: { attempts: 1, windowStart: new Date(), updatedAt: new Date() },
        });
      return;
    }
    await this.db
      .update(loginIpAttempts)
      .set({ attempts: row.attempts + 1, updatedAt: new Date() })
      .where(eq(loginIpAttempts.ipHash, ipHash));
  }

  async clear(ipHash: string) {
    await this.db.delete(loginIpAttempts).where(eq(loginIpAttempts.ipHash, ipHash));
  }
}
