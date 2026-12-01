import { describe, expect, it } from 'vitest';
import {
  canEditDocument,
  documentStatusLabel,
  documentStatusVariant,
  formatVariance,
  hasVariance as hasBillVariance,
  purchaseLineTotal,
  remainingOf,
} from './procurement';

describe('procurement display helpers', () => {
  it('labels document statuses in business language', () => {
    expect(documentStatusLabel('DRAFT')).toBe('Draft');
    expect(documentStatusLabel('PARTIALLY_RECEIVED')).toBe('Partially Received');
    expect(documentStatusLabel('CONVERTED')).toBe('Converted');
  });

  it('maps document statuses to semantic badge variants', () => {
    expect(documentStatusVariant('DRAFT')).toBe('outline');
    expect(documentStatusVariant('SUBMITTED')).toBe('warning');
    expect(documentStatusVariant('POSTED')).toBe('success');
    expect(documentStatusVariant('REJECTED')).toBe('destructive');
  });

  it('allows editing only drafts', () => {
    expect(canEditDocument('DRAFT')).toBe(true);
    expect(canEditDocument('SENT')).toBe(false);
    expect(canEditDocument('POSTED')).toBe(false);
  });

  it('calculates a purchase line total without floating point drift', () => {
    expect(purchaseLineTotal('3', '10.25')).toBe('30.750000');
    expect(purchaseLineTotal('0.333333', '3')).toBe('0.999999');
  });

  it('calculates remaining quantity from ordered and received', () => {
    expect(remainingOf('10', '4')).toBe('6.000000');
    expect(remainingOf('10', '10')).toBe('0.000000');
  });

  it('detects and formats bill variances', () => {
    expect(hasBillVariance({ quantityVariance: '0', priceVariance: '0' })).toBe(false);
    expect(formatVariance('2.000000')).toBe('+2.000000');
    expect(formatVariance('-1.5')).toBe('-1.5');
    expect(formatVariance('0.000000')).toBe('0.000000');
  });
});
