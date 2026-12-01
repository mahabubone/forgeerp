import 'reflect-metadata';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { CreateCustomerDto, CreateSupplierDto, ContactDto } from './dto';

describe('partner DTO validation', () => {
  it('accepts a customer with a valid contact', async () => {
    const contact = Object.assign(new ContactDto(), {
      name: 'Purchase Lead',
      email: 'lead@example.test',
    });
    const dto = Object.assign(new CreateCustomerDto(), {
      code: 'CUST-001',
      name: 'Example Customer',
      contacts: [contact],
    });
    expect(await validate(dto)).toEqual([]);
  });

  it('rejects an invalid contact email', async () => {
    const contact = Object.assign(new ContactDto(), { name: 'Lead', email: 'not-an-email' });
    const dto = Object.assign(new CreateCustomerDto(), {
      code: 'CUST-001',
      name: 'Example Customer',
      contacts: [contact],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts a supplier with lead-time notes', async () => {
    const dto = Object.assign(new CreateSupplierDto(), {
      code: 'SUP-001',
      name: 'Example Supplier',
      leadTimeNotes: 'Two weeks',
    });
    expect(await validate(dto)).toEqual([]);
  });
});
