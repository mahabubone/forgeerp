const ALLOWED = new Set(['application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/csv']);
export const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function isAllowedMime(mime: string): boolean {
  return ALLOWED.has(mime.toLowerCase());
}

export function safeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, '_').slice(-120);
}