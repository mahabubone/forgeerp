import { describe, expect, it } from 'vitest';
import { DEFAULT_THRESHOLDS, evaluateThresholds, percentile, thresholdsFromEnv } from './perf-math';

describe('performance gate helpers', () => {
  it('computes percentiles', () => {
    expect(percentile([], 0.95)).toBe(0);
    expect(percentile([5, 1, 3, 2, 4], 0.5)).toBe(3);
    expect(percentile([5, 1, 3, 2, 4], 1)).toBe(5);
  });

  it('evaluates configured thresholds', () => {
    expect(evaluateThresholds({ listP95: 200, createP95: 400, dashboardP95: 1000 })).toEqual([]);
    expect(evaluateThresholds({ listP95: 400, createP95: 600, dashboardP95: 2000 })).toHaveLength(3);
    const relaxed = thresholdsFromEnv({ PERF_LIST_P95_MS: '500', PERF_CREATE_P95_MS: '600', PERF_DASHBOARD_P95_MS: '3000' });
    expect(evaluateThresholds({ listP95: 400, createP95: 600, dashboardP95: 2000 }, relaxed)).toEqual([]);
  });

  it('uses documented defaults', () => {
    expect(DEFAULT_THRESHOLDS).toEqual({ listMs: 300, createMs: 500, dashboardMs: 1500 });
  });
});
