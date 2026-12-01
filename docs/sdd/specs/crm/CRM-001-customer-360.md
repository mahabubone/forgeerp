# CRM-001 — Customer relationship (accounts, contacts, activity)

> **Module:** CRM  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §9, §24

---

## 1. Summary

### User problem

Customers (BP-001) hold only basic profile and credit data. There is no place to record contacts, interactions, or a customer 360 view.

### Desired outcome

A CRM-lite capability: customer accounts with multiple contacts, interaction notes, and a 360 view linking profile, balances, orders, and activity.

### Scope

**In scope**

- Customer contacts (name, role, email, phone, active).
- Interaction/activity notes (type, date, summary, follow-up).
- Customer 360 view: profile + AR balance + recent orders + activity.
- Organization scoping and permissions.

**Out of scope**

- Sales pipeline/deal stages and forecasting.
- Marketing automation and email campaigns.
- Full help-desk/ticketing.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Sales / Administrator | Maintain contacts and activity | `crm.manage` |
| Viewer | View customer 360 | `crm.view` |

## 3. Preconditions and assumptions

- BP-001 customer records exist.
- CRM reuses the customer as the account.

### Open questions

- **OQ-1:** Separate account entity or reuse customer? Default: reuse customer.
- **OQ-2:** Pipeline stages now? Default: no.

## 4. User workflow

1. A sales user opens a customer 360.
2. Adds contacts and logs interactions.
3. Views balances and recent orders alongside activity.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-CRM-001-001 | Org scope | All CRM data MUST be organization scoped. |
| BR-CRM-001-002 | Link to customer | Contacts/activity MUST reference a customer in the org. |
| BR-CRM-001-003 | Read-only financials | 360 financial figures MUST derive from posted records. |

## 6. Acceptance criteria

- Add a contact and an interaction to a customer.
- 360 shows AR balance and recent orders.
- Cross-org access rejected.

## 7. Verification plan (test-first)

- Unit: 360 aggregation helpers.
- Integration: contacts/activity persistence, org scoping.
- API: permissions.
- E2E: customer → contact → interaction → 360.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User approved at the gate. | User |

## 9. Completion record

- **Implemented in:** R4 — `apps/api` (customer contacts/activity, customer 360 (profile + financials + orders), migration `0013_sour_the_hunter.sql`) and `apps/web` (module page).
- **Tests:** unit + integration (r4-modules) + API (r4-modules) + E2E (r4-modules-workflow). Full suite 274 tests pass.
- **Verified date:** 2026-12-01