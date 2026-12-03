import { describe, expect, it } from 'vitest';
import { isAllowedMime, safeFileName } from './file-validation';

describe('file validation', () => {
  it('allows only listed MIME types', () => {
    expect(isAllowedMime('application/pdf')).toBe(true);
    expect(isAllowedMime('application/x-msdownload')).toBe(false);
  });

  it('sanitizes names', () => {
    expect(safeFileName('../../invoice.pdf')).toBe('.._.._invoice.pdf');
    expect(safeFileName('a b.txt')).toBe('a_b.txt');
  });
});