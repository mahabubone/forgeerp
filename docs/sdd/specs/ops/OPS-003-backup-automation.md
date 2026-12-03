# OPS-003 — Backup automation and restore drill

> **Module:** ops  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Backups are scheduled, retained, and periodically verified by an automated restore drill into a disposable database.

### Scope
**In scope:** scheduled `pg_dump`, retention policy, restore-drill job, verification report, failure alerting in logs, documented recovery objective.
**Out of scope:** production orchestration, offsite storage, point-in-time recovery beyond pg_dump/pg_restore.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Engineer | Inspect backup reports | Local/staging shell |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-OPS-003-001 | Backups MUST be restorable into a fresh database. |
| BR-OPS-003-002 | Restore drills MUST run on a schedule and record results. |
| BR-OPS-003-003 | Backup files MUST NOT be committed or contain secrets. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `pnpm backup:run`, `pnpm backup:verify`, `pnpm backup:report` | CLI commands | Local/staging shell |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: filename/retention helpers. Integration: dump → restore → query in temp DB. Docs: update backup-restore.md. No API.

## 8. Dependencies

- A1 worker can schedule the job.
- OPS-001 logging.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** OPS-003 — Backup automation and restore drill; see repository modules and migrations.
- **Tests:** unit helpers + executed backup/restore drill; full suite 393 tests pass.
- **Verified date:** 2026-12-03

- **Known limitation:** Backup script and restore drill are executed; scheduling is manual/documented.
