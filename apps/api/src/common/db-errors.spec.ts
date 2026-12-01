import { describe, expect, it } from 'vitest';
import { isUniqueViolation } from './db-errors';

describe('isUniqueViolation', () => {
  it('detects a direct PostgreSQL unique violation', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true);
  });

  it('detects a violation wrapped by Drizzle in cause', () => {
    const error = { name: 'DrizzleQueryError', cause: { code: '23505' } };
    expect(isUniqueViolation(error)).toBe(true);
  });

  it('does not classify other database errors as unique violations', () => {
    expect(isUniqueViolation({ name: 'Error', cause: { code: '23503' } })).toBe(false);
    expect(isUniqueViolation(new Error('boom'))).toBe(false);
  });
});
