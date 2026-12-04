export interface PerfThresholds {
  listMs: number;
  createMs: number;
  dashboardMs: number;
}

export const DEFAULT_THRESHOLDS: PerfThresholds = {
  listMs: 300,
  createMs: 500,
  dashboardMs: 1500,
};

export function percentile(samples: number[], fraction: number): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * fraction)] ?? 0;
}

export function evaluateThresholds(
  results: { listP95: number; createP95: number; dashboardP95: number },
  thresholds: PerfThresholds = DEFAULT_THRESHOLDS,
): string[] {
  const failures: string[] = [];
  if (results.listP95 > thresholds.listMs) {
    failures.push(`list p95 ${results.listP95.toFixed(1)}ms exceeds ${thresholds.listMs}ms`);
  }
  if (results.createP95 > thresholds.createMs) {
    failures.push(`create p95 ${results.createP95.toFixed(1)}ms exceeds ${thresholds.createMs}ms`);
  }
  if (results.dashboardP95 > thresholds.dashboardMs) {
    failures.push(`dashboard p95 ${results.dashboardP95.toFixed(1)}ms exceeds ${thresholds.dashboardMs}ms`);
  }
  return failures;
}

export function thresholdsFromEnv(env: Record<string, string | undefined> = process.env): PerfThresholds {
  return {
    listMs: Number(env.PERF_LIST_P95_MS ?? DEFAULT_THRESHOLDS.listMs),
    createMs: Number(env.PERF_CREATE_P95_MS ?? DEFAULT_THRESHOLDS.createMs),
    dashboardMs: Number(env.PERF_DASHBOARD_P95_MS ?? DEFAULT_THRESHOLDS.dashboardMs),
  };
}
