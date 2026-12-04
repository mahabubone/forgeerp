const VALID = new Set(['daily', 'weekly', 'monthly']);

export function isValidFrequency(value: string): boolean {
  return VALID.has(value);
}

export function isDue(lastRunAt: Date | null, now: Date, frequency: string): boolean {
  if (!lastRunAt) return true;
  const hours = (now.getTime() - lastRunAt.getTime()) / 3600000;
  if (frequency === 'daily') return hours >= 24;
  if (frequency === 'weekly') return hours >= 24 * 7;
  return hours >= 24 * 28;
}