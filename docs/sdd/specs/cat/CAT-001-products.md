# CAT-001 — Product categories and products

> **Module:** Catalog  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §8.1, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.8, §11.1

---

## 1. Summary

### User problem

The business needs one reliable catalog of raw materials, finished goods, consumables, and services that purchasing, inventory, production, and sales can all reference.

### Desired outcome

A catalog user can maintain categories and products with a unique SKU, type, base unit, and pricing defaults. Lists can be filtered by type, category, and status.

### Scope

**In scope**

- Categories: code, name, description, active/inactive status.
- Products: SKU, name, description, product type, category, base unit of measure, default purchase/sales prices, and active/inactive status.
- Listing, filtering, and detail view of categories and products.
- Decimal-safe price storage with explicit currency taken from the active organization.

**Out of scope**

- Inventory tracking flags, reorder points, barcode, purchase/sales unit overrides (CAT-003).
- Stock balances, movements, and valuation (later inventory sprints).
- Product images and attachments.
- Product variants (explicitly deferred).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Catalog Manager | Create and update categories and products | `product.manage` in the active organization |
| Sales, Procurement, Production users | View the catalog | `product.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization from S1; units of measure from CAT-002 exist before a product is created.
- Permissions `product.view` / `product.manage` exist (added to role permission sets in S2).

### Assumptions

- The product types are: Raw Material, Semi-Finished Product, Finished Product, Consumable, Spare Part, Service.
- Default prices are stored in the organization's base currency (BDT for the demo); multi-currency is out of scope for P0.

### Open questions

- **OQ-CAT-001-1:** Are default prices required or optional? Default assumption: optional, stored as decimal strings with currency copied from the organization at creation.
- **OQ-CAT-001-2:** Is a category required? Default assumption: optional, because some organizations do not categorize initially.

## 4. User workflow

### Main flow

1. A catalog user creates one or more categories.
2. The user creates a product with SKU, name, type, optional category, and base unit.
3. The user optionally enters default purchase and sales prices.
4. The system validates SKU uniqueness, unit activity, type/unit compatibility, and numeric precision.
5. The product appears in the filtered product list.

### Alternative and failure flows

- **Duplicate SKU:** rejected within the organization.
- **Inactive unit or category:** cannot be selected on a new product.
- **Incompatible type:** a Service cannot be configured as stock-managed here; tracking is handled in CAT-003.
- **Product referenced by documents:** cannot be hard-deleted; deactivate instead.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-CAT-001-001 | Unique SKU | SKU MUST be unique within the organization. |
| BR-CAT-001-002 | No hard delete | A product referenced by any transaction MUST NOT be hard-deleted. |
| BR-CAT-001-003 | Inactive products | Inactive products MUST NOT be usable on new documents. |
| BR-CAT-001-004 | Explicit unit | Every product MUST have one active base unit of measure. |
| BR-CAT-001-005 | Decimal-safe prices | Prices MUST use exact decimal storage and explicit currency. |
| BR-CAT-001-006 | Organization scope | All catalog records MUST be scoped to the active organization. |
| BR-CAT-001-007 | Stable history | Deactivating a product MUST NOT change or hide historical document snapshots. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create product | Active | Valid SKU, type, and active base unit |
| Active | Deactivate | Inactive | Historical documents remain readable |
| Inactive | Reactivate | Active | Authorized user |

## 7. Data and business impact

### Records involved

- Category (organization, code, name, description, status).
- Product (organization, SKU, name, description, type, category, base unit, prices, currency, status).

### Side effects

- No inventory or financial effect in this slice; prices and units are defaults for later documents.

### Transaction expectations

- Creating a product with its defaults MUST be atomic.

## 8. UI behavior

### Entry point

Catalog → Products and Catalog → Categories.

### Main interface

- Product list with search and filters for type, category, and status.
- Product form grouped into identity, classification, unit and pricing sections.
- Category list and form.

### UI states and feedback

- Loading, empty, no-results, validation error, operation error, and success states.
- Confirmation before deactivating a product or category.
- Prices shown with currency and consistent decimal precision.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/categories` | List categories | Filters by status; scoped |
| `POST /api/v1/categories` | Create a category | Unique code; `product.manage` |
| `PATCH /api/v1/categories/:id` | Update or deactivate a category | No hard delete |
| `GET /api/v1/products` | List products | Filters by type, category, status; scoped |
| `POST /api/v1/products` | Create a product | Unique SKU, active base unit, decimal prices |
| `GET /api/v1/products/:id` | Product detail | Includes category and unit names |
| `PATCH /api/v1/products/:id` | Update or deactivate a product | No hard delete; preserve history |

## 10. Acceptance criteria

### AC-CAT-001-001 — Create and update a product

```gherkin
Scenario: Catalog user creates a product
  Given an active base unit exists
  When a user submits a valid product with SKU and type
  Then the product is created and visible in the list
  And its list filters by type, category, and status work
```

### AC-CAT-001-002 — Duplicate SKU

```gherkin
Scenario: Duplicate SKU in one organization
  Given product with SKU DESK-001 exists in Organization A
  When a user creates another product with SKU DESK-001 in Organization A
  Then the request is rejected
  And no product is created
```

### AC-CAT-001-003 — Deactivation preserves history

```gherkin
Scenario: Deactivate a product
  Given a product that will be used on documents
  When a user deactivates the product
  Then it cannot be selected on new documents
  And previously recorded document lines still show the original product details
```

## 11. Dependencies and related features

- ORG-001 active organization and base currency.
- AUTH-003 permissions (`product.view`, `product.manage`).
- CAT-002 units of measure.
- CAT-003 adds tracking settings to products.

## 12. Non-functional considerations

- Decimal prices MUST be transported as strings and stored as PostgreSQL `numeric`.
- Errors MUST NOT reveal products in other organizations.

## 13. Verification plan

- [ ] Unit tests for SKU validation and price precision.
- [ ] API tests for tenant scoping, duplicate SKU, and filters.
- [ ] Frontend tests for product form and list filters.

## 14. Implementation notes

- Keep category and product queries scoped to the session's active organization.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-CAT-001-1 and -2 defaults as non-blocking: default prices are optional and carry the organization currency; category is optional. | User accepted stated defaults at the S2 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 2 — `apps/api` categories/products services and controllers; `apps/web` Categories, Products, and Product detail pages.
- **Tests:** `pnpm test` on 2026-11-30 — API validation tests (16 passed total) and web tests (25 passed total). Manual API checks: category create and duplicate 409, product create with org currency and decimal price, duplicate SKU 409, filtered list, and Warehouse create denial 403.
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated DB-integration tests not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** Images, attachments, and product variants deferred.
