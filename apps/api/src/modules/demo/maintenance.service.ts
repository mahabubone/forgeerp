import { OnApplicationBootstrap, OnModuleDestroy, Inject, Injectable } from '@nestjs/common';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { SessionCleanupService } from '../../jobs/session-cleanup.service';
import { DemoProvisioningService } from './demo.service';

const RETENTION_DAYS = 7;

/**
 * Optional lightweight cleanup for deployments without a standalone worker
 * (for example Render free web service with WORKER_ENABLED=false).
 */
@Injectable()
export class MaintenanceService implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null;
  private readonly cleanup: SessionCleanupService;

  constructor(
    @Inject(DRIZZLE) db: Database,
    @Inject(DemoProvisioningService) private readonly demo: DemoProvisioningService,
  ) {
    this.cleanup = new SessionCleanupService(db);
  }

  onApplicationBootstrap() {
    if (process.env.IN_PROCESS_MAINTENANCE !== 'true') return;
    const raw = Number(process.env.MAINTENANCE_INTERVAL_MS ?? 15 * 60 * 1000);
    const intervalMs = Number.isFinite(raw) && raw >= 30_000 ? raw : 15 * 60 * 1000;
    this.timer = setInterval(() => {
      void this.runOnce().catch(() => undefined);
    }, intervalMs);
    this.timer.unref?.();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async runOnce() {
    await this.cleanup.purge(new Date(), RETENTION_DAYS);
    await this.demo.cleanupExpired(new Date());
  }
}
