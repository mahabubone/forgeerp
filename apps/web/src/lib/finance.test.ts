import { describe, expect, it } from 'vitest';
import {
  balanceStatus,
  financeLineTotal,
  journalTotals,
  reportTitle,
} from './finance';

describe('finance display helpers', () => {
  it('totals journal lines exactly', () => {
    expect(journalTotals([
      { debit: '100', credit: '0' },
      { debit: '0', credit: '100' },
    ])).toEqual({ debits: '100.000000', credits: '100.000000', balanced: true });
  });

  it('calculates a finance line total', () => {
    expect(financeLineTotal('3', '12.5')).toBe('37.500000');
  });

  it('labels balance reconciliation', () => {
    expect(balanceStatus(true)).toBe('Balanced');
    expect(balanceStatus(false)).toBe('Not balanced');
  });

  it('titles reports', () => {
    expect(reportTitle('trial-balance')).toBe('Trial Balance');
    expect(reportTitle('profit-and-loss')).toBe('Profit and Loss');
  });
});