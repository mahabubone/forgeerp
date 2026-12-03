# OPS-005 — Automated backup scheduling

> **Module:** ops  
> **Status:** Verified  
> **Priority:** Post-P0 (operational partial closure)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-plan.md`](../../../sdd/operational-readiness-plan.md)

---

## 1. Summary

Backups run on a defined schedule through the existing worker, with retention and restore-drill verification reported.

### Scope
**In scope:** BullMQ repeatable backup job, pg_dump invocation using DATABASE_URL (host client) or Docker Compose locally, retention policy, restore drill schedule, failure audit/log, documentation.
**Out of scope:** offsite storage, PITR, Kubernetes CronJobs.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| System | Run scheduled backups | Worker job |
| Engineer | Inspect reports | Shell/docs |

## 3. Open questions

- **OQ-1:** Exact thresholds/retention/cadence to be confirmed at approval gate; defaults are stated in rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-OPS-005-001 | Backup MUST be restorable into a fresh database. |
| BR-OPS-005-002 | Restore drill MUST run at a documented cadence. |
| BR-OPS-005-003 | Failure MUST be logged and not silently ignored. |
| BR-OPS-005-004 | Backup files MUST remain outside git and free of secrets. |

## 5. REST API / operational interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| Worker job `backup-run` | Schedule backup | Configurable cron |
| CLI `pnpm backup:run`, `pnpm backup:verify` | Manual trigger | Shell |

## 6. Acceptance criteria

- Happy path and important failure cases pass at unit, integration, API, and E2E/worker levels.
- No secrets, raw IPs, or credentials appear in logs, responses, or audit records.
- Organization scoping and permissions enforced server-side where applicable.

## 7. Verification plan (test-first)

Unit: schedule/retention helpers. Integration: dump → restore into temp DB. Worker: repeatable job registration. Docs: staging guide updated.

## 8. Dependencies

- OPS-003 scripts.
- A1 worker infrastructure.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** n
- **Verified date:** 2026-12-04
