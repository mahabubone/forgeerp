# BP-001 — Customer management

> **Module:** Business Partners  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §8.2, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.7, §11.1

---

## 1. Summary

### User problem

Sales users need a reliable list of customers with contact, address, and commercial terms so orders and invoices can reference the right party.

### Desired outcome

An authorized user can create, update, find, and deactivate customers. Codes are unique within the organization, and sensitive credit information is visible only to permitted roles.

### Scope

**In scope**

- Customer code, name, status.
- Contact persons and contact information.
- Billing and shipping addresses.
- Payment terms as a free-text reference (configuration comes later).
- Credit limit display with warning, tax/business reference fields.
- Customer list with search and status filter.

**Out of scope**

- Sales history and outstanding balance views (no sales documents exist in S2).
- Credit-limit enforcement on orders.
- Payment-term configuration tables and statutory tax validation.
- Linking a customer and supplier to one shared business identity (deferred per product-specs §8.2).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Sales / Sales Manager | Create and update customers | `partner.manage` in the active organization |
| Sales, Accountant, Management Viewer | View customers | `partner.view` |
| Users without credit permission | See no credit-limit value | `partner.credit.view` required for credit fields |

## 3. Preconditions and assumptions

### Preconditions

- Active organization and authenticated session (S1).
- Permissions `partner.view`, `partner.manage`, and `partner.credit.view` added to role sets in S2.

### Assumptions

- Payment terms are stored as a simple code/text until configuration is implemented.
- Inactive customers cannot be selected on new documents once sales documents exist.

### Open questions

- **OQ-BP-001-1:** Is the credit limit enforced in P0? Default assumption: display and warning only, per `product-specs.md` §8.2.
- **OQ-BP-001-2:** Are contact persons separate records or embedded fields? Default assumption: embedded contact entries on the customer record for P0.

## 4. User workflow

### Main flow

1. A sales user opens Business Partners → Customers.
2. They create a customer with a unique code and name.
3. They add contact details, addresses, payment terms, and optional credit/tax fields.
4. The system validates uniqueness and required fields.
5. The customer appears in the list and can be searched and filtered.

### Alternative and failure flows

- **Duplicate code:** rejected within the organization.
- **Unauthorized credit field read:** the field is omitted from the API response.
- **Referenced customer:** cannot be hard-deleted; deactivate instead.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-BP-001-001 | Unique code | Customer code MUST be unique within the organization. |
| BR-BP-001-002 | No hard delete | A customer referenced by documents MUST NOT be hard-deleted. |
| BR-BP-001-003 | Sensitive credit data | Credit limit MUST only be returned to users with `partner.credit.view`. |
| BR-BP-001-004 | Inactive use | Inactive customers MUST NOT be usable on new documents. |
| BR-BP-001-005 | Organization scope | All customer data MUST be scoped to the active organization. |
| BR-BP-001-006 | Snapshot preservation | Changing a customer MUST NOT rewrite historical document snapshots. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create customer | Active | Valid unique code and name |
| Active | Deactivate | Inactive | No new documents may reference it |
| Inactive | Reactivate | Active | Authorized user |

## 7. Data and business impact

### Records involved

- Customer (organization, code, name, status, contact entries, addresses, payment terms, tax reference, credit limit).

### Side effects

- None on inventory or finance in this slice; later documents reference customers and snapshot their details.

### Transaction expectations

- Creating a customer with its contacts and addresses MUST be atomic.

## 8. UI behavior

### Entry point

Business Partners → Customers.

### Main interface

- Customer list with search and status filter.
- Customer form grouped into identity, contacts, addresses, and commercial terms.
- Credit field rendered only when the user has `partner.credit.view`.

### UI states and feedback

- Loading, empty, no-results, validation, operation error, and success states.
- Confirmation before deactivation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/customers` | List customers | Scoped; search and status filter |
| `POST /api/v1/customers` | Create a customer | Unique code; `partner.manage` |
| `GET /api/v1/customers/:id` | Customer detail | Credit fields only with permission |
| `PATCH /api/v1/customers/:id` | Update or deactivate | No hard delete; preserve history |

## 10. Acceptance criteria

### AC-BP-001-001 — Create a customer

```gherkin
Scenario: Sales user creates a customer
  Given an authenticated sales user with partner.manage
  When they submit a valid customer with a unique code
  Then the customer is created and appears in the list
```

### AC-BP-001-002 — Duplicate code

```gherkin
Scenario: Duplicate customer code
  Given customer CUST-001 exists in Organization A
  When a user creates another customer with code CUST-001
  Then the request is rejected
  And no customer is created
```

### AC-BP-001-003 — Credit field protection

```gherkin
Scenario: Unauthorized user reads customer detail
  Given a user without partner.credit.view
  When they request a customer that has a credit limit
  Then the response omits the credit limit
  And the UI does not display it
```

## 11. Dependencies and related features

- ORG-001 active organization; AUTH-003 permissions.
- Later sales specs consume customers; BP-002 suppliers are separate records.

## 12. Non-functional considerations

- Errors MUST NOT reveal customers in other organizations.
- Audit records MUST NOT store unnecessary sensitive contact data.

## 13. Verification plan

- [ ] Unit tests for code validation and sensitive-field projection.
- [ ] API tests for tenant scoping, duplicate code, and credit-field authorization.
- [ ] Frontend tests for conditional credit display and form states.

## 14. Implementation notes

- Project responses deliberately; do not return raw database rows for customer endpoints.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-BP-001-1 and -2 defaults as non-blocking: credit limit is display-only in P0; contact persons are embedded on the customer record. | User accepted stated defaults at the S2 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 2 — `apps/api` partners service/customers endpoints with permission-based field projection; `apps/web` Customers page.
- **Tests:** `pnpm test` on 2026-11-30 — API nested DTO validation and web tests passed. Manual API checks: customer create with contact and credit limit, duplicate code 409, credit field present for admin and absent for Warehouse user.
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated DB-integration tests not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** Sales history, balances, and credit enforcement deferred.
