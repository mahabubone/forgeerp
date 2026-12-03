import { describe, expect, it } from 'vitest';
import { backupFileName, withinRetention } from './backup-math';

describe('backup helpers', () => {
  it('builds sortable backup names', () => {
    expect(backupFileName(new Date('2026-12-03T12:00:00.000Z'))).toBe('forgerp-2026-12-03T12-00-00-000Z.dump');
  });

  it('filters by retention window', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const files = [
      { name: 'new.dump', createdAt: new Date('2026-12-01T12:00:00Z') },
      { name: 'old.dump', createdAt: new Date('2026-11-01T12:00:00Z') },
    ];
    expect(withinRetention(files, 7, now).map((f) => f.name)).toEqual(['new.dump']);
  });
});