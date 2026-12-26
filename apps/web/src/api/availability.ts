export type ApiUnavailableReason = 'network' | 'gateway';

type ApiUnavailableListener = (reason: ApiUnavailableReason) => void;

const listeners = new Set<ApiUnavailableListener>();

/** Subscribe to transient API-unavailable signals (network failure or 502/503/504). */
export function subscribeApiUnavailable(listener: ApiUnavailableListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Notify listeners that the API is likely waking/unavailable; used by ApiWakeGate. */
export function notifyApiUnavailable(reason: ApiUnavailableReason): void {
  for (const listener of [...listeners]) {
    listener(reason);
  }
}
