import { describe, expect, it } from 'vitest';
import { canReview, evidenceMatches } from './review-math';

describe('statutory review helpers', () => {
  it('allows only a different user to review a draft', () => {
    expect(canReview('DRAFT', 'REVIEWED', 'author-1', 'reviewer-1')).toBe(true);
    expect(canReview('DRAFT', 'REVIEWED', 'author-1', 'author-1')).toBe(false);
    expect(canReview('REVIEWED', 'REVIEWED', 'author-1', 'reviewer-1')).toBe(false);
    expect(canReview('DRAFT', 'FILED', 'author-1', 'reviewer-1')).toBe(false);
  });

  it('reconciles evidence lines to the draft total', () => {
    expect(evidenceMatches([{ debit: '0', credit: '100.000000' }], '100.000000')).toBe(true);
    expect(evidenceMatches([{ debit: '10.000000', credit: '100.000000' }], '90.000000')).toBe(true);
    expect(evidenceMatches([{ debit: '0', credit: '100.000000' }], '99.000000')).toBe(false);
  });
});
