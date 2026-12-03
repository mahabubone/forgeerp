const SECRET_KEYS = ['password', 'token', 'secret', 'authorization', 'cookie'];

export function redact(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value !== 'object') return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    output[key] = SECRET_KEYS.some((secret) => key.toLowerCase().includes(secret))
      ? '[redacted]'
      : redact(item);
  }
  return output;
}

export function log(level: 'info' | 'warn' | 'error', message: string, context: Record<string, unknown> = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    requestId: context.requestId ?? null,
    context: redact(context),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
  return entry;
}