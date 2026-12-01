import { describe, expect, it } from 'vitest';
import {
  countVariance,
  documentNumber,
  transferMovements,
} from './gap-math';

describe('gap-closure helpers', () => {
  it('creates paired transfer movements', () => {
    expect(transferMovements('5')).toEqual([
      { direction: 'out', quantity: '5.000000' },
      { direction: 'in', quantity: '5.000000' },
    ]);
  });

  it('calculates count variance as counted minus system', () => {
    expect(countVariance('10', '8')).toBe('-2.000000');
    expect(countVariance('10', '12')).toBe('2.000000');
  });

  it('formats document numbers with year and sequence', () => {
    expect(documentNumber('SO', 2026, 1)).toBe('SO-2026-000001');
  });
});