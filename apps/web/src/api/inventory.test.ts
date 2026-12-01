import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './client';
import { inventoryQueryString } from '../lib/inventory';

afterEach(() => {
  vi.unstubAllGlobals();
});

function mockJson(status: number, payload: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('inventory API client usage', () => {
  it('builds filtered stock URLs without empty parameters', async () => {
    const fetchMock = mockJson(200, []);
    const query = inventoryQueryString({ productId: 'p1', warehouseId: '' });

    await api.get(`/stock${query ? `?${query}` : ''}`);

    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/stock?productId=p1');
  });

  it('sends decimal values as exact strings for an opening balance', async () => {
    const fetchMock = mockJson(201, { id: 'm1' });
    const payload = {
      productId: 'p1',
      warehouseId: 'w1',
      quantity: '10.000000',
      unitCost: '12.500000',
      movementDate: '2026-01-05',
      reference: 'OPEN-1',
    };

    await api.post('/stock/opening-balance', payload);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual(payload);
    expect(String(init.body)).toContain('"quantity":"10.000000"');
  });

  it('posts a release reason to the release action endpoint', async () => {
    const fetchMock = mockJson(200, { id: 'r1', status: 'released' });

    await api.post('/reservations/r1/release', { reason: 'Order cancelled' });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/reservations/r1/release');
    expect(JSON.parse(String(init.body))).toEqual({ reason: 'Order cancelled' });
  });
});
