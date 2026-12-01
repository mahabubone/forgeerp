export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  const seen = new Set<object>();

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const candidate = current as { code?: unknown; cause?: unknown };
    if (candidate.code === '23505') return true;
    current = candidate.cause;
  }
  return false;
}
