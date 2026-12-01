import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, exchangeRates } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { isPositiveRate } from './money';
import { CreateExchangeRateDto } from './exchange-rate-dto';

@Injectable()
export class ExchangeRatesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(exchangeRates).where(eq(exchangeRates.organizationId, organizationId));
  }

  async create(organizationId: string, dto: CreateExchangeRateDto, actor: RequestUser) {
    if (!isPositiveRate(dto.rate)) throw new BadRequestException('Rate must be a positive decimal');
    const fromCurrency = dto.fromCurrency.trim().toUpperCase();
    const toCurrency = dto.toCurrency.trim().toUpperCase();
    if (fromCurrency === toCurrency) throw new BadRequestException('Currencies must differ');

    const [existing] = await this.db
      .select()
      .from(exchangeRates)
      .where(
        and(
          eq(exchangeRates.organizationId, organizationId),
          eq(exchangeRates.fromCurrency, fromCurrency),
          eq(exchangeRates.toCurrency, toCurrency),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await this.db
        .update(exchangeRates)
        .set({ rate: dto.rate, effectiveDate: new Date(dto.effectiveDate), status: 'active', updatedAt: new Date() })
        .where(eq(exchangeRates.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await this.db
      .insert(exchangeRates)
      .values({
        organizationId,
        fromCurrency,
        toCurrency,
        rate: dto.rate,
        effectiveDate: new Date(dto.effectiveDate),
        status: 'active',
      })
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'exchange_rate.created',
      entityType: 'exchange_rate',
      entityId: created.id,
      summary: `Set rate ${fromCurrency}->${toCurrency} = ${created.rate}`,
    });
    return created;
  }
}