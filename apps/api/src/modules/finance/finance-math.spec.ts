import { describe, expect, it } from 'vitest';
import {
  agingBucket,
  allocatePayment,
  balanceSheetTotals,
  inventoryValue,
  journalIsBalanced,
  pnlTotals,
  reversalLines,
  trialBalanceTotals,
} from './finance-math';

describe('finance decimal math', () => {
  it('checks journal balance', () => {
    expect(journalIsBalanced([{ debit: '100', credit: '0' }, { debit: '0', credit: '100' }])).toBe(true);
    expect(journalIsBalanced([{ debit: '100', credit: '0' }, { debit: '0', credit: '90' }])).toBe(false);
  });

  it('swaps debit and credit for reversals', () => {
    expect(reversalLines([{ debit: '100', credit: '0', accountId: 'a' }])).toEqual([
      { debit: '0', credit: '100', accountId: 'a' },
    ]);
  });

  it('allocates payments FIFO and keeps unallocated amounts', () => {
    const result = allocatePayment('100', [
      { id: 'inv1', outstanding: '60' },
      { id: 'inv2', outstanding: '80' },
    ]);
    expect(result.allocations).toEqual([
      { id: 'inv1', amount: '60.000000' },
      { id: 'inv2', amount: '40.000000' },
    ]);
    expect(result.unallocated).toBe('0.000000');
  });

  it('assigns aging buckets', () => {
    expect(agingBucket(0)).toBe('current');
    expect(agingBucket(15)).toBe('1-30');
    expect(agingBucket(45)).toBe('31-60');
    expect(agingBucket(120)).toBe('90+');
  });

  it('computes trial balance totals', () => {
    expect(trialBalanceTotals([{ debit: '10', credit: '0' }, { debit: '0', credit: '10' }])).toEqual({
      debits: '10.000000',
      credits: '10.000000',
      balanced: true,
    });
  });

  it('computes P&L and balance sheet totals', () => {
    expect(pnlTotals({ revenue: '500', expense: '300' })).toEqual({
      revenue: '500.000000',
      expense: '300.000000',
      net: '200.000000',
    });
    expect(balanceSheetTotals({ assets: '1000', liabilities: '400', equity: '600' })).toEqual({
      assets: '1000.000000',
      liabilitiesPlusEquity: '1000.000000',
      balanced: true,
    });
  });

  it('values inventory exactly', () => {
    expect(inventoryValue('10', '100.5')).toBe('1005.000000');
  });
});