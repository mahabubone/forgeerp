# HRM-001 — Employee records (lite)

> **Module:** HRM  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §24, §26.3

---

## 1. Summary

### User problem

There is no record of employees beyond application users. Basic HR data (employment, department, manager) is missing.

### Desired outcome

A lite HR module: employee records with employment details, department, manager, and status, linkable to an application user.

### Scope

**In scope**

- Employee record: code, name, email, department, title, manager, hire date, status.
- Optional link to an application user.
- Organization scoping and permissions.

**Out of scope**

- Payroll, leave, and statutory HR compliance.
- Performance reviews and org-chart tooling.
- Recruitment.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| HR / Administrator | Maintain employees | `hrm.manage` |
| Viewer | View employees | `hrm.view` |

## 3. Preconditions and assumptions

- Organization exists.
- No payroll integration.

### Open questions

- **OQ-1:** Link to user required? Default: optional.
- **OQ-2:** Departments as free text or records? Default: free text for now.

## 4. User workflow

1. An HR user creates an employee record.
2. Optionally links an application user.
3. Views/updates employment details.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-HRM-001-001 | Org scope | Employees MUST be organization scoped. |
| BR-HRM-001-002 | Unique code | Employee codes MUST be unique within the org. |
| BR-HRM-001-003 | No payroll | The module MUST NOT compute pay or statutory items. |

## 6. Acceptance criteria

- Create an employee and link a user.
- Duplicate code rejected.
- Cross-org access rejected.

## 7. Verification plan (test-first)

- Unit: code normalization.
- Integration: persistence, uniqueness, org scoping.
- API: permissions.
- E2E: create employee → link user → view.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User approved at the gate. | User |

## 9. Completion record

- **Implemented in:** R4 — `apps/api` (employee records (CRUD, unique code, status), migration `0013_sour_the_hunter.sql`) and `apps/web` (module page).
- **Tests:** unit + integration (r4-modules) + API (r4-modules) + E2E (r4-modules-workflow). Full suite 274 tests pass.
- **Verified date:** 2026-12-01