import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateConversionDto, CreateProductDto, UpdateTrackingDto } from './dto';

describe('catalog DTO validation', () => {
  it('accepts a decimal conversion factor with at most six places', async () => {
    const dto = Object.assign(new CreateConversionDto(), {
      fromUnitId: '11111111-1111-4111-8111-111111111111',
      toUnitId: '22222222-2222-4222-8222-222222222222',
      factor: '1.123456',
    });
    expect(await validate(dto)).toEqual([]);
  });

  it('rejects a factor with too many decimal places', async () => {
    const dto = Object.assign(new CreateConversionDto(), {
      fromUnitId: '11111111-1111-4111-8111-111111111111',
      toUnitId: '22222222-2222-4222-8222-222222222222',
      factor: '1.1234567',
    });
    expect(await validate(dto)).toHaveLength(1);
  });

  it('rejects an unknown product type', async () => {
    const dto = Object.assign(new CreateProductDto(), {
      sku: 'DESK-001',
      name: 'Office Desk',
      productType: 'Mystery',
      baseUnitId: '11111111-1111-4111-8111-111111111111',
    });
    expect(await validate(dto)).toHaveLength(1);
  });

  it('rejects a negative reorder point', async () => {
    const dto = Object.assign(new UpdateTrackingDto(), { reorderPoint: '-2' });
    expect(await validate(dto)).toHaveLength(1);
  });
});
