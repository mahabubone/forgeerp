# INV-006 — Transfers, adjustments, and stock counts

> **Module:** Inventory  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §5.1, §11.2, §11.4, §11.5

---

## 1. Summary

Close the remaining P0 inventory gaps: moving stock between warehouses, authorized corrections, and basic counts with variances. All changes must create traceable stock movements.

### Scope

- **Transfers:** header (number, source/output warehouse, date, notes) and lines; posting creates paired `transfer_out` and `transfer_in` movements with a shared transfer reference.
- **Adjustments:** header (number, warehouse, date, reason) and lines; posting creates `adjustment_in`/`adjustment_out` movements; negative stock policy applies.
- **Stock counts:** header (warehouse, date, status) and counted lines; posting creates adjustment movements for variances and shows counted vs system quantity.
- Organization scoping, permissions, and audit entries.

### Out of scope

- Batch/serial tracking, cycle counting schedules, and approval limits.
- Intercompany transfers and landed cost.
- Editing posted transfers/adjustments/counts.

## 2. Actors and access

| Actor | Responsibility | Permission |
| ----- | -------------- | ---------- |
| Warehouse Officer | Create/post transfers, adjustments, counts | `inventory.transfer`, `inventory.manage`, `inventory.view` |
| Accountant / Viewer | View records | `inventory.view` |

## 3. Business rules

| ID | Rule |
| -- | ---- |
| BR-INV-006-001 | Every posted transfer MUST create source-out and destination-in movements with one transfer reference. |
| BR-INV-006-002 | Adjustments MUST record a reason and create adjustment movements. |
| BR-INV-006-004 | Count variances MUST create adjustment movements; counts themselves do not change stock until posted. |
| BR-INV-006-005 | Posted transfers/adjustments/counts MUST be immutable. |
| BR-INV-006-006 | Negative stock policy applies to all outbound movements. |
| BR-INV-006-007 | All records MUST be organization scoped. |

## 4. Acceptance criteria

- Transfer 5 units from A to B: A on-hand −5, B +5, two movements share a transfer reference.
- Adjustment +2 with reason creates an adjustment_in movement.
- Count 8 vs system 10 posts a −2 adjustment and shows the variance.
- Over-issue/negative stock rejected.
- Posted records cannot be edited.

## 5. Verification plan (test-first)

1. Unit: transfer pairing, variance calculation, reason validation.
2. Integration: atomic paired movements, org scoping, immutability, concurrency.
3. API: permissions, 400/403/409.
4. E2E: transfer → stock overview both sides; adjustment; count variance.

## 6. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| — | None yet. | — |

## 7. Completion record

- **Implemented in:** INV-006 gap-closure slice
- **Tests:** 53 API unit, 56 integration, 38 API, 8 E2E (gap-inventory integration + gap API)
- **Verified date:** 2026-12-01