export interface SessionLike {
  expiresAt: Date;
  revokedAt: Date | null;
}

export function isStaleSession(
  session: SessionLike,
  now: Date,
  retentionDays: number,
): boolean {
  if (session.expiresAt.getTime() <= now.getTime()) return true;
  if (!session.revokedAt) return false;
  const cutoff = now.getTime() - retentionDays * 24 * 60 * 60 * 1000;
  return session.revokedAt.getTime() <= cutoff;
}

export function staleSessionCutoff(now: Date, retentionDays: number): Date {
  return new Date(now.getTime() - retentionDays * 24 * 60 * 60 * 1000);
}