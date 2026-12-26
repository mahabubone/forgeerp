import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiWakeGate } from './ApiWakeGate';
import { notifyApiUnavailable } from '../api/availability';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderGate(
  child: ReactNode = <div>Application ready</div>,
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ApiWakeGate>{child}</ApiWakeGate>
    </QueryClientProvider>,
  );
  return { ...utils, queryClient };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ApiWakeGate', () => {
  it('mounts the app immediately when the API is already awake', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    renderGate();

    expect(await screen.findByText('Application ready')).toBeInTheDocument();
    expect(screen.queryByText(/Waking up the ForgeERP API/)).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/health/live');
  });

  it('waits for the grace period before showing the wake dialog while a probe is pending', async () => {
    vi.useFakeTimers();
    let resolveProbe: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveProbe = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderGate();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(screen.getByRole('heading', { name: 'Waking up the ForgeERP API' })).toBeInTheDocument();
    expect(screen.queryByText('Application ready')).not.toBeInTheDocument();

    await act(async () => {
      resolveProbe?.(jsonResponse(200, { status: 'ok' }));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText('Application ready')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('retries a failed health probe, shows the wake dialog, then closes it when the API wakes', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, { status: 'error' }))
      .mockResolvedValueOnce(jsonResponse(200, { status: 'ok', commit: 'abc123' }));
    vi.stubGlobal('fetch', fetchMock);

    renderGate();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Waking up the ForgeERP API' })).toBeInTheDocument();
    expect(screen.getByText('Sending a wake-up signal to the API server…')).toBeInTheDocument();
    expect(screen.getByText(/Attempt 1/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry now' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();
    expect(screen.queryByText('Application ready')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Application ready')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lets the visitor retry immediately without waiting for the backoff timer', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, { status: 'error' }))
      .mockResolvedValueOnce(jsonResponse(200, { status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    renderGate();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Retry now' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Application ready')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows offline copy and retries immediately when the connection returns', async () => {
    vi.useFakeTimers();
    const onlineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, { status: 'error' }))
      .mockResolvedValueOnce(jsonResponse(200, { status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    renderGate();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(
      screen.getByText('You appear to be offline. Waiting for a connection…'),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    onlineSpy.mockReturnValue(true);
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Application ready')).toBeInTheDocument();
  });

  it('reopens the wake dialog after a mid-session API failure and refreshes active queries on recovery', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    let resolveSecondProbe: ((response: Response) => void) | undefined;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { status: 'ok' }))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveSecondProbe = resolve;
          }),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderGate(
      <div>
        <span>Child mounted</span>
        <input aria-label="note" defaultValue="keep me" />
      </div>,
      queryClient,
    );
    expect(await screen.findByText('Child mounted')).toBeInTheDocument();
    expect(invalidateSpy).not.toHaveBeenCalled();

    act(() => {
      notifyApiUnavailable('gateway');
    });

    expect(
      await screen.findByRole('heading', { name: 'Waking up the ForgeERP API again' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();
    expect(screen.getByText('Child mounted')).toBeInTheDocument();
    expect(screen.getByLabelText('note')).toHaveValue('keep me');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecondProbe?.(jsonResponse(200, { status: 'ok' }));
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Child mounted')).toBeInTheDocument();
    expect(screen.getByLabelText('note')).toHaveValue('keep me');
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
  });
});
