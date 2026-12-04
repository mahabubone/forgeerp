# STAT-002 — Statutory draft review and evidence

> **Module:** Compliance  
> **Status:** Verified  
> **Priority:** Follow-up slice (still gated)  
> **Owner:** Product / Engineering + Tax reviewer  
> **Created:** 2026-12-04  
> **Related:** [`STAT-001`](./STAT-001-statutory-filings.md), [`product-specs.md`](../../../product-specs.md) §20.3, [`next-slices-plan.md`](../../../sdd/next-slices-plan.md)

---

## 1. Summary

STAT-001 produces draft VAT/TDS summaries but has no named reviewer, no review decision, and no line-level evidence. This slice adds a review workflow and traceable evidence for those drafts. It is **not** a statutory filing engine, makes **no compliance claim**, and adds no submission or government-format output.

### Scope

**In scope:** named reviewer identity on a draft, `DRAFT → REVIEWED` transition with separation of duties, immutable reviewed snapshot, source-journal evidence list and reconciliation total, CSV export for reviewer use, audit events, tests and docs.

**Out of scope:** jurisdiction rules, filing formats, NBR submission, payroll computation, TDS/VAT rate changes, any claim of compliance.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Accountant | Generate and submit a draft for review | `stat.manage` |
| Tax reviewer | Approve or reject a draft | `stat.review` |
| Auditor | Read review history | `stat.view` |

## 3. Open questions

- **OQ-1:** Does `stat.review` need a dedicated starter role, or can it be assigned to an existing role? Default: dedicated Tax Reviewer role.
- **OQ-2:** May a reviewer reject back to `DRAFT` for regeneration? Default: yes, with audit and a new generation required.
- **OQ-3:** Confirm CSV export is for reviewer working papers only; default: yes, clearly labelled draft.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-STAT-002-001 | No UI or document MAY claim statutory compliance or present a reviewed draft as a filed return. |
| BR-STAT-002-002 | A draft MUST be generated from posted journals in its period and organization only. |
| BR-STAT-002-003 | Reviewer and generator MUST be different authenticated users. |
| BR-STAT-002-004 | A `REVIEWED` draft MUST be immutable; regeneration requires a new draft or explicit reset to `DRAFT` with audit. |
| BR-STAT-002-005 | Evidence MUST list source journal IDs, dates, and amounts and MUST reconcile to the draft total. |
| BR-STAT-002-006 | All operations MUST be organization scoped and audited. |
| BR-STAT-002-007 | No submission endpoint or jurisdiction-specific format MAY be added under this spec. |

## 5. REST API / user interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/statutory-filings/generate` | Existing draft generation | Unchanged STAT-001 rules |
| `POST /api/v1/statutory-filings/:id/review` | Approve or reject | `stat.review`, different actor, explicit status |
| `GET /api/v1/statutory-filings/:id/evidence` | Source journal lines and reconciliation | Org scoped, `stat.view` |
| `GET /api/v1/statutory-filings/:id/export` | Reviewer CSV working paper | Labelled draft, `stat.view` |

## 6. Acceptance criteria

- A draft can be generated, reviewed by a different user, and becomes immutable while `REVIEWED`.
- Evidence reconciles exactly to the draft total and is organization scoped.
- Reviewer and generator cannot be the same user for a review action.
- No compliance claim, submission, or filing format appears in UI, API, or docs.

## 7. Verification plan (test-first)

- Unit: status transitions and reconciliation math.
- Integration: organization scoping, separation of duties, immutability, audit records.
- API: permission boundaries, invalid transitions, evidence and export response shapes.
- Browser E2E: generate → review → inspect evidence, with a no-compliance-claim banner throughout.

## 8. Dependencies

- STAT-001 draft service and schema.
- CONFIG-001 tax account configuration.
- Access module permissions and starter roles.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** unit (review math), integration (separation of duties, immutability, evidence), API (permissions, CSV), 1 API E2E, 1 browser E2E
- **Verified date:** 2026-12-04
