import { describe, expect, it } from 'vitest';
import { parseStatementCsv, statementLineKey } from './statement-import';

describe('statement import parser', () => {
  it('parses valid rows and skips a header', () => {
    const result = parseStatementCsv('date,description,amount\n2026-11-01,Receipt,100\n2026-11-02,Payment,-50');
    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({ lineDate: '2026-11-01', description: 'Receipt', amount: '100' });
  });

  it('reports invalid rows without dropping valid ones', () => {
    const result = parseStatementCsv('2026-11-01,Receipt,100\nnot-a-date,Bad,10\n2026-11-03,NoAmount,xyz');
    expect(result.rows).toHaveLength(1);
    expect(result.errors).toHaveLength(2);
  });

  it('builds a stable key for duplicate detection', () => {
    expect(statementLineKey({ lineDate: '2026-11-01', description: 'Receipt', amount: '100' })).toBe(
      '2026-11-01|Receipt|100.000000',
    );
    expect(statementLineKey({ lineDate: '2026-11-01', description: 'Receipt', amount: '100.000000' })).toBe(
      '2026-11-01|Receipt|100.000000',
    );
  });
});