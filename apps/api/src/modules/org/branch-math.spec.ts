import { describe, expect, it } from 'vitest';
import { canAccessBranch, normalizeBranchCode } from './branch-math';

describe('branch helpers', () => {
  it('normalizes branch codes to trimmed uppercase', () => {
    expect(normalizeBranchCode(' main ')).toBe('MAIN');
    expect(normalizeBranchCode('wh-01')).toBe('WH-01');
  });

  it('treats a null scope as access to all branches', () => {
    expect(canAccessBranch(null, 'any-branch')).toBe(true);
  });

  it('limits a branch-scoped user to their branch', () => {
    expect(canAccessBranch('branch-a', 'branch-a')).toBe(true);
    expect(canAccessBranch('branch-a', 'branch-b')).toBe(false);
  });
});