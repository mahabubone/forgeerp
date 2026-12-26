import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Dialog } from '@forgerp/ui';
import { subscribeApiUnavailable } from '../api/availability';
import { probeApiHealth } from '../api/health';

const WAKE_GRACE_MS = 250;
const PROBE_TIMEOUT_MS = 8_000;
const RETRY_DELAYS_MS = [1_500, 2_000, 3_000, 4_000, 5_000];
const SLOW_HINT_MS = 45_000;

type WakeReason = 'boot' | 'reconnect';
type WakePhase = 'checking' | 'waking' | 'ready';

interface WakeRequest {
  id: number;
  reason: WakeReason;
  startedAt: number;
}

interface WakeView {
  phase: WakePhase;
  reason: WakeReason;
  attempt: number;
  startedAt: number;
}

function formatElapsed(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function statusCopy(attempt: number, elapsedMs: number, isOnline: boolean): string {
  if (!isOnline) return 'You appear to be offline. Waiting for a connection…';
  if (elapsedMs >= SLOW_HINT_MS) {
    return 'Free-tier cold starts can take a minute or two. Still trying automatically…';
  }
  if (attempt > 1) return 'Still waking the API server — retrying automatically…';
  return 'Sending a wake-up signal to the API server…';
}

export function ApiWakeGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const nextIdRef = useRef(0);
  const hasBootedRef = useRef(false);
  const wakeActiveRef = useRef(true);
  const [hasBooted, setHasBooted] = useState(false);
  const [request, setRequest] = useState<WakeRequest | null>(() => ({
    id: nextIdRef.current++,
    reason: 'boot',
    startedAt: Date.now(),
  }));
  const [view, setView] = useState<WakeView>(() => ({
    phase: 'checking',
    reason: 'boot',
    attempt: 0,
    startedAt: Date.now(),
  }));
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  const retryNow = useCallback(() => {
    if (!wakeActiveRef.current) return;
    setRequest((previous) =>
      previous
        ? { id: nextIdRef.current++, reason: previous.reason, startedAt: previous.startedAt }
        : previous,
    );
  }, []);

  // Run the retry loop for each wake cycle. Cleanup aborts an in-flight probe.
  useEffect(() => {
    if (!request) return;
    const { reason, startedAt } = request;
    const booting = !hasBootedRef.current;
    let cancelled = false;
    let attempt = 0;
    let controller: AbortController | undefined;
    let graceTimer: ReturnType<typeof setTimeout> | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    wakeActiveRef.current = true;
    setView({
      phase: booting ? 'checking' : 'waking',
      reason,
      attempt: 0,
      startedAt,
    });
    setElapsedMs(Math.max(0, Date.now() - startedAt));

    if (booting) {
      graceTimer = setTimeout(() => {
        if (cancelled) return;
        setView((previous) =>
          previous.phase === 'checking' ? { ...previous, phase: 'waking' } : previous,
        );
      }, WAKE_GRACE_MS);
    }

    const runAttempt = async () => {
      if (cancelled) return;
      attempt += 1;
      const currentAttempt = attempt;
      setView((previous) => ({
        ...previous,
        phase: booting && previous.phase === 'checking' ? 'checking' : 'waking',
        attempt: currentAttempt,
        startedAt,
      }));
      controller = new AbortController();
      const result = await probeApiHealth({
        timeoutMs: PROBE_TIMEOUT_MS,
        signal: controller.signal,
      });
      if (cancelled) return;

      if (result.ok) {
        if (graceTimer) clearTimeout(graceTimer);
        if (retryTimer) clearTimeout(retryTimer);
        wakeActiveRef.current = false;
        hasBootedRef.current = true;
        setHasBooted(true);
        setView({ phase: 'ready', reason, attempt: currentAttempt, startedAt });
        setRequest(null);
        if (!booting) {
          void queryClient.invalidateQueries();
        }
        return;
      }

      const delay = RETRY_DELAYS_MS[Math.min(currentAttempt - 1, RETRY_DELAYS_MS.length - 1)];
      retryTimer = setTimeout(() => {
        if (!cancelled) void runAttempt();
      }, delay);
    };

    void runAttempt();

    return () => {
      cancelled = true;
      if (graceTimer) clearTimeout(graceTimer);
      if (retryTimer) clearTimeout(retryTimer);
      controller?.abort();
    };
  }, [queryClient, request]);

  // Update the elapsed timer only while a wake cycle is active.
  useEffect(() => {
    if (!request) return;
    const update = () => setElapsedMs(Math.max(0, Date.now() - request.startedAt));
    update();
    const interval = setInterval(update, 1_000);
    return () => clearInterval(interval);
  }, [request]);

  // Reopen the wake dialog if the API sleeps/fails during an active session.
  useEffect(() => {
    return subscribeApiUnavailable(() => {
      if (!hasBootedRef.current || wakeActiveRef.current) return;
      wakeActiveRef.current = true;
      setRequest({
        id: nextIdRef.current++,
        reason: 'reconnect',
        startedAt: Date.now(),
      });
    });
  }, []);

  // Resume immediately when the browser reconnects or the tab becomes visible.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      retryNow();
    };
    const handleOffline = () => setIsOnline(false);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') retryNow();
    };

    if (typeof navigator !== 'undefined') setIsOnline(navigator.onLine);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [retryNow]);

  const dialog =
    view.phase === 'waking' ? (
      <Dialog
        open
        onOpenChange={() => undefined}
        dismissible={false}
        title={
          view.reason === 'reconnect'
            ? 'Waking up the ForgeERP API again'
            : 'Waking up the ForgeERP API'
        }
        description={
          view.reason === 'reconnect'
            ? 'The demo API went back to sleep while this tab was idle. Reconnecting usually takes 30–60 seconds.'
            : 'The demo API sleeps after inactivity on the free hosting tier. First wake-up usually takes 30–60 seconds.'
        }
        className="max-w-md"
        footer={
          <Button variant="outline" size="sm" onClick={retryNow}>
            Retry now
          </Button>
        }
      >
        <div className="space-y-4" aria-busy="true">
          <div className="relative overflow-hidden rounded-lg border border-border bg-muted/40 p-4">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className="forge-wake-mark relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground shadow-sm"
              >
                F
                <span className="forge-wake-glow absolute -right-1 -top-1 h-3 w-3 rounded-sm bg-brand" />
              </div>
              <div className="min-w-0 space-y-1">
                <p role="status" aria-live="polite" className="text-sm font-medium text-foreground">
                  {statusCopy(Math.max(view.attempt, 1), elapsedMs, isOnline)}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  Elapsed {formatElapsed(elapsedMs)} · Attempt {Math.max(view.attempt, 1)}
                </p>
              </div>
              <div className="ml-auto flex h-6 items-end gap-1" aria-hidden="true">
                <span className="forge-wake-ember h-1.5 w-1.5 rounded-full bg-brand" />
                <span className="forge-wake-ember forge-wake-ember-1 h-1.5 w-1.5 rounded-full bg-brand" />
                <span className="forge-wake-ember forge-wake-ember-2 h-1.5 w-1.5 rounded-full bg-brand" />
              </div>
            </div>
          </div>
          <div
            className="forge-wake-progress h-1.5 overflow-hidden rounded-full bg-muted"
            aria-hidden="true"
          >
            <span className="forge-wake-progress-bar block h-full rounded-full bg-primary" />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            You can keep this tab open. The demo will open automatically as soon as the API
            responds — no refresh needed.
          </p>
        </div>
      </Dialog>
    ) : null;

  if (!hasBooted) {
    return (
      <>
        <div
          aria-hidden="true"
          className="min-h-screen bg-gradient-to-b from-secondary/60 to-background"
          data-testid="api-wake-backdrop"
        />
        {dialog}
      </>
    );
  }

  return (
    <>
      {children}
      {dialog}
    </>
  );
}
