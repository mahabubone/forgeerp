import { describe, expect, it } from 'vitest';
import {
  auditSummarySanitize,
  csvRow,
  notificationTypeLabel,
  unreadNotifications,
} from './reporting-math';

describe('reporting display helpers', () => {
  it('escapes CSV cells safely', () => {
    expect(csvRow(['a,b', 'say "hi"', 'line\nbreak'])).toBe('"a,b","say ""hi""","line\nbreak"');
  });

  it('labels notification types', () => {
    expect(notificationTypeLabel('approval_required')).toBe('Approval required');
    expect(notificationTypeLabel('low_stock')).toBe('Low stock');
  });

  it('filters unread notifications', () => {
    const rows = [
      { id: '1', readAt: null },
      { id: '2', readAt: new Date() },
    ];
    expect(unreadNotifications(rows).map((row) => row.id)).toEqual(['1']);
  });

  it('sanitizes audit summaries', () => {
    expect(auditSummarySanitize('password=secret token=abc Posted journal JE-1')).toBe('[redacted] [redacted] Posted journal JE-1');
  });
});