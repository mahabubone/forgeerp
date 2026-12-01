import { BadRequestException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { exchangeRates, organizations } from '../../db/schema';
import { convertToBase } from './money';
import type { FinanceTransaction } from './account-map';

export async function resolveBaseAmount(
  tx: FinanceTransaction,
  organizationId: string,
  amount: string,
  currency?: string,
): Promise<{ currency: string; baseAmount: string; baseCurrency: string }> {
  const [org] = await tx
    .select({ baseCurrency: organizations.baseCurrency })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  const baseCurrency = org?.baseCurrency ?? 'BDT';
  const resolved = currency?.trim().toUpperCase() || baseCurrency;
  if (resolved === baseCurrency) {
    return { currency: resolved, baseAmount: amount, baseCurrency };
  }

  const [rate] = await tx
    .select()
    .from(exchangeRates)
    .where(
      and(
        eq(exchangeRates.organizationId, organizationId),
        eq(exchangeRates.fromCurrency, resolved),
        eq(exchangeRates.toCurrency, baseCurrency),
        eq(exchangeRates.status, 'active'),
      ),
    )
    .limit(1);
  if (!rate) throw new BadRequestException('Exchange rate not configured');
  return { currency: resolved, baseAmount: convertToBase(amount, rate.rate), baseCurrency };
}