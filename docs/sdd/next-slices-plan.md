# ForgeERP — Next Slices Plan

> **Status:** Verified — N1–N3 implemented and verified on 2026-12-04  
> **Version:** 1.0  
> **Created:** 2026-12-04  
> **Related:** [`spec-index.md`](./spec-index.md), [`partials-closure-plan.md`](./partials-closure-plan.md)

---

## 1. Goal

Close the browser half of email verification, make the generic production SMTP transport operable, and add a safe review/evidence layer to statutory drafts. No other product scope is opened by this plan.

## 2. Slices

| Slice | Spec | Outcome |
| ----- | ---- | ------- |
| N1 | AUTH-010 | Verify email from a browser link; resend from settings |
| N2 | NOTIF-005 | `pnpm email:check` plus staging SMTP validation runbook |
| N3 | STAT-002 | Review workflow, evidence and reconciliation for statutory drafts; still no compliance claim |

## 3. Order and dependencies

1. **N1** — depends on verified AUTH-009 endpoints.
2. **N2** — depends on verified NOTIF-004 provider resolution; independent of N1.
3. **N3** — depends on verified STAT-001; independent, but larger, so it follows the smaller slices.

Recommended execution order: N1 → N2 → N3, each verified before the next starts.

## 4. Out of scope

- Pushing to GitHub or running CI there; nothing is pushed without a separate decision.
- Bank feeds, cash pooling, advanced treasury, payroll computation.
- Statutory filing formats, submission endpoints, or any compliance claim.
- Vendor-specific email SDKs or a chosen SMTP provider; the transport remains generic.
- New caching, queues beyond the approved worker, or infrastructure expansion.

## 5. Consent

| Slices | Plan confirmed | Specs approved | Consent | Date |
| ------ | -------------- | -------------- | ------- | ---- |
| N1–N3 | Confirmed | Approved | Granted | 2026-12-04 | User confirmed plan, approved all specs, accepted defaults, consented to all slices |

## 6. Verification record

- `pnpm lint`, `pnpm typecheck`, `pnpm build` — passed.
- `pnpm test:all` — 441 tests passed (115 API unit, 81 web unit, 129 integration, 98 API, 18 E2E).
- `pnpm test:coverage`, `pnpm test:contract` — passed.
- `pnpm --filter @forgerp/web test:e2e` — 94 browser tests passed.
- `pnpm email:check` — passed against local Mailpit; failed with non-zero exit and redacted output against an invalid host.
- Migration `0027` widens the statutory status check to permit `REVIEWED`; reviewed drafts remain draft working papers only.
