import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VerifyEmailPage } from './VerifyEmailPage';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.pushState({}, '', '/');
});

describe('verify email page', () => {
  it('confirms a token from the link', async () => {
    window.history.pushState({}, '', '/verify-email?token=abc123456789012');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    render(<VerifyEmailPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));

    await waitFor(() => expect(screen.getByText(/Email verified/)).toBeTruthy());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/auth/email/verify');
    expect(JSON.parse(String(init.body))).toEqual({ token: 'abc123456789012' });
  });

  it('shows a generic failure and does not reveal account existence', async () => {
    window.history.pushState({}, '', '/verify-email?token=bad');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Account user@example.test does not exist' }), { status: 400 }),
    ));

    render(<VerifyEmailPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));

    await waitFor(() => expect(screen.getByText(/invalid or has expired/)).toBeTruthy());
    expect(screen.queryByText(/user@example.test/)).toBeNull();
  });

  it('disables confirmation when the link has no token', () => {
    window.history.pushState({}, '', '/verify-email');
    render(<VerifyEmailPage />);
    expect(screen.getByRole('button', { name: 'Verify email' })).toHaveProperty('disabled', true);
  });
});
