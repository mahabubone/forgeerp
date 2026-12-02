import { describe, expect, it } from 'vitest';
import { netTaxAmount } from './statutory-math';

describe('statutory draft helpers', () => {
  it('computes net tax as credits minus debits', () => {
    expect(netTaxAmount([
      { debit: '0', credit: '100' },
      { debit: '20', credit: '0' },
      { debit: '0', credit: '5' },
    ])).toBe('85.000000');
    expect(netTaxAmount([])).toBe('0.000000');
  });
});