import { describe, expect, it } from 'vitest';
import { combineAccounts } from './consolidation-math';

describe('consolidation helpers', () => {
  it('combines accounts by code across entities', () => {
    const rows = combineAccounts([
      { code: 'CASH', name: 'Cash', accountType: 'Asset', debit: '100', credit: '0' },
      { code: 'CASH', name: 'Cash', accountType: 'Asset', debit: '50', credit: '0' },
      { code: 'REV', name: 'Revenue', accountType: 'Revenue', debit: '0', credit: '150' },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0].code).toBe('CASH');
    expect(rows[0].debit).toBe('150.000000');
    expect(rows[1].credit).toBe('150.000000');
  });
});