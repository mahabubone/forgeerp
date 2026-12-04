import { describe, expect, it } from 'vitest';
import { pdfFilename, pdfSummary } from './pdf-math';

describe('PDF helpers', () => {
  it('builds safe filenames', () => {
    expect(pdfFilename('sales_invoice', 'INV/2026/1')).toBe('sales-invoice-INV-2026-1.pdf');
  });

  it('renders a text summary', () => {
    expect(pdfSummary([{ label: 'Total', value: '100.000000' }])).toBe('Total: 100.000000');
  });
});