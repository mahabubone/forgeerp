# PROC-001 — Basic purchase requisition

> **Module:** Procurement  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §10.2, §10.3, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.3, §8.3

---

## 1. Summary

### User problem

Departments need to request materials before a purchase order is raised, with a clear approval decision, but a full requisition workflow is not needed for the first release.

### Desired outcome

A requester can create a basic requisition, submit it, and have an authorized approver approve or reject it. An approved requisition can be converted into a purchase order; a purchase order can also be created directly.

### Scope

**In scope**

- Requisition header: number, requester, needed date, warehouse, notes.
- Lines: product, quantity, unit, optional note.
- States and explicit actions: Draft → Submitted → Approved/Rejected → Converted/Closed.
- Conversion to a purchase order draft (PROC-002).

**Out of scope**

- Multi-step approval chains, approval limits, and budget checks.
- Requisition merging across multiple departments.
- Automatic supplier or price selection.
- Inventory or financial postings (requisitions create none).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Requester (Sales, Procurement, Warehouse, Production) | Create and submit requisitions | `procurement.create` |
| Approver / Procurement Manager | Approve or reject | `procurement.approve` |
| All authorized roles | View requisitions | `procurement.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization (S1), products and units (S2), warehouses (S3).

### Assumptions

- A requisition is optional; purchase orders do not require one.
- One approver decision is sufficient for P0.

### Open questions

- **OQ-PROC-001-1:** Is a needed date required? Default assumption: optional.
- **OQ-PROC-001-2:** Can a rejected requisition be resubmitted? Default assumption: no; create a new one.

## 4. User workflow

### Main flow

1. A requester creates a draft requisition with lines.
2. The requester submits it for approval.
3. An approver approves or rejects it with a note.
4. An approved requisition can be converted into a purchase order draft.
5. The requisition shows its status and the resulting purchase order reference.

### Alternative and failure flows

- **Empty lines:** submission rejected.
- **Inactive product or warehouse:** rejected.
- **Unauthorized approval:** rejected by the backend.
- **Double submit/convert:** idempotent or rejected; no duplicate purchase order is created.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-PROC-001-001 | Explicit states | Status changes MUST use defined actions, not arbitrary updates. |
| BR-PROC-001-002 | No side effects | A requisition MUST NOT change stock or finance records. |
| BR-PROC-001-003 | Organization scope | Requisitions MUST be scoped to the active organization. |
| BR-PROC-001-004 | One conversion | An approved requisition MUST convert to at most one purchase order. |
| BR-PROC-001-005 | Valid lines | Lines MUST reference active products and active warehouses. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Submit | SUBMITTED | At least one valid line |
| SUBMITTED | Approve | APPROVED | Actor has `procurement.approve` |
| SUBMITTED | Reject | REJECTED | Reason recorded |
| APPROVED | Convert | CONVERTED | Valid purchase order draft created in same transaction |
| DRAFT/SUBMITTED | Cancel | CANCELLED | Not already converted |

## 7. Data and business impact

### Records involved

- Requisition header and lines; conversion reference to purchase order.
- Audit record for submit, approve, reject, and convert.

### Side effects

- None on inventory or finance.

### Transaction expectations

- Conversion MUST create the purchase order draft and mark the requisition converted atomically.

## 8. UI behavior

### Entry point

Procurement → Purchase Requisitions.

### Main interface

- List with status filter; detail with header, lines, status, and linked purchase order.
- Form with line editor; submit, approve, reject, and convert actions.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Confirmation before reject/cancel; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/purchase-requisitions` | List | Scoped, status filter |
| `POST /api/v1/purchase-requisitions` | Create draft | Valid lines |
| `GET /api/v1/purchase-requisitions/:id` | Detail | Includes lines and status |
| `POST /api/v1/purchase-requisitions/:id/submit` | Submit | Requires lines |
| `POST /api/v1/purchase-requisitions/:id/approve` | Approve | `procurement.approve` |
| `POST /api/v1/purchase-requisitions/:id/reject` | Reject | Reason required |
| `POST /api/v1/purchase-requisitions/:id/convert` | Convert to purchase order | Atomic; idempotent |

## 10. Acceptance criteria

### AC-PROC-001-001 — Create and submit

```gherkin
Scenario: Requester submits a requisition
  Given a draft requisition with one valid line
  When the requester submits it
  Then its status is SUBMITTED
  And no stock or finance record is created
```

### AC-PROC-001-002 — Approval permission

```gherkin
Scenario: Unauthorized approval
  Given a submitted requisition and a user without procurement.approve
  When they call the approve endpoint
  Then the backend rejects the request
  And the requisition stays SUBMITTED
```

### AC-PROC-001-003 — Single conversion

```gherkin
Scenario: Convert twice
  Given an approved requisition already converted to a purchase order
  When convert is called again
  Then no second purchase order is created
```

## 11. Dependencies and related features

- S1 organization/permissions, S2 products/units, S3 warehouses, PROC-002 purchase orders.

## 12. Non-functional considerations

- Document numbers MUST be unique and concurrency-safe within the organization.

## 13. Verification plan (test-first)

1. **Unit first:** state transitions and conversion idempotency rules.
2. **Integration:** organization scope, line validation, atomic conversion, and one-conversion constraint.
3. **API:** validation, `procurement.create`/`approve` permissions, and state-action status codes.
4. **E2E:** create → submit → approve → convert → purchase order draft.

## 14. Implementation notes

- Keep requisition numbers concurrency-safe using the organization numbering sequence.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-PROC-001-1 and -2 defaults: needed date is optional and rejected requisitions are not resubmitted. | User accepted stated defaults at the S4 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 4 — `apps/api` requisitions service/controller and migration 0003; `apps/web` Requisitions page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). Manual checks: create/submit/approve/convert, unique numbers, state rejection, and single conversion.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the procurement workflow. Supplier payments, finance posting, returns, and tolerance configuration remain for later slices.
