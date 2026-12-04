export function backupFileName(now: Date): string {
  return `forgerp-${now.toISOString().replace(/[:.]/g, '-')}.dump`;
}

export function withinRetention(files: Array<{ name: string; createdAt: Date }>, days: number, now = new Date()) {
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return files.filter((file) => file.createdAt.getTime() >= cutoff);
}