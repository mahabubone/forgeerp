import { describe, expect, it } from 'vitest';
import {
  BASELINE_COMMIT,
  DEMO_ROLES,
  INTEGRITY_RULES,
  MODULES,
  REPO_URL,
  TECH_STACK,
  VERIFIED_DATE,
  WORKFLOW_STEPS,
} from './content';

describe('public showcase content', () => {
  it('describes the five-step connected narrative in order', () => {
    expect(WORKFLOW_STEPS.map((step) => step.title)).toEqual([
      'Procure',
      'Produce',
      'Sell',
      'Collect',
      'Inspect',
    ]);
    expect(WORKFLOW_STEPS.every((step) => step.evidence.includes('→'))).toBe(true);
  });

  it('lists verified module routes and demo role presets', () => {
    expect(MODULES.length).toBeGreaterThanOrEqual(8);
    expect(MODULES.every((module) => module.route.startsWith('/'))).toBe(true);
    expect(DEMO_ROLES.map((role) => role.id)).toEqual([
      'executive',
      'warehouse',
      'production',
      'sales',
      'admin',
    ]);
  });

  it('keeps evidence metadata factual and consistent', () => {
    expect(REPO_URL).toContain('github.com');
    expect(BASELINE_COMMIT).toMatch(/^[0-9a-f]{40}$/);
    expect(VERIFIED_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(INTEGRITY_RULES.length).toBeGreaterThanOrEqual(5);
    expect(TECH_STACK.length).toBeGreaterThanOrEqual(5);
  });
});
