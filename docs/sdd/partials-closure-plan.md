# ForgeERP — Operational Partials Closure Plan

> **Status:** Verified — F1–F5 implemented and verified on 2026-12-04  
> **Version:** 1.0  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-plan.md`](./operational-readiness-plan.md) §6, [`spec-index.md`](./spec-index.md)

---

## 1. Goal

Close the five documented partials from the operational-readiness release. No new product scope beyond those partials.

## 2. Slices

| Slice | Spec | Partial | Outcome |
| ----- | ---- | ------- | ------- |
| F1 | AUTH-008 | Per-IP throttling + CSRF | Transport hardening |
| F2 | AUTH-009 | Email verification | Verified invites and email changes |
| F3 | OPS-005 | Scheduled backups | Automated backup + restore drill |
| F4 | OPS-006 | CI performance gate | §22.2 thresholds asserted in CI |
| F5 | NOTIF-004 | Production email provider | Configurable SMTP transport |

## 3. Order and dependencies

1. **F1 + F2** identity security — independent of each other but both need browser tests.
2. **F5** email provider — required before F2 is meaningful outside local development.
3. **F3 + F4** operations — independent, can follow.

Recommended execution order: F5 → F2 → F1 → F3 → F4.

## 4. Out of scope

- Reopening statutory filings, bank feeds, consolidation, or treasury.
- Caching/hot-store, WAF, external rate-limit services, object storage, PITR, horizontal scaling.
- Any implementation before spec approval and slice-scoped consent.

## 5. Consent

| Slices | Plan confirmed | Specs approved | Consent | Date |
| ------ | -------------- | -------------- | ------- | ---- |
| F1–F5 | Confirmed | Approved | Granted | 2026-12-04 | User confirmed plan, approved all five specs, accepted defaults, consented to all slices |

## 6. Verification record

- `pnpm lint`, `pnpm typecheck`, `pnpm build` — passed.
- `pnpm test:all` — 427 tests passed (111 API unit, 77 web unit, 127 integration, 95 API, 17 E2E).
- `pnpm test:coverage`, `pnpm test:contract` — passed.
- `pnpm --filter @forgerp/web test:e2e` — 91 browser tests passed.
- `pnpm test:perf:ci` — local run against seeded API: list p95 9.4 ms, create p95 12.2 ms, dashboard p95 20.3 ms (thresholds 300/500/1500 ms).
- Backup + restore drill — real `pg_dump`/`pg_restore` run in Docker mode; 1 organization verified after restore.
