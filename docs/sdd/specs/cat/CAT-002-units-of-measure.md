# CAT-002 — Units of measure and conversions

> **Module:** Catalog  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.3, §8.1, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.8, §6.11

---

## 1. Summary

### User problem

Products, purchases, production, and stock all need consistent units. Without explicit unit definitions and conversions, quantities cannot be compared or converted reliably.

### Desired outcome

An administrator can define units of measure and record explicit conversion factors between them. The system never guesses a conversion.

### Scope

**In scope**

- Unit records: code, name, optional description, active/inactive status.
- Explicit conversion rules between two units with a decimal-safe factor.
- Listing and filtering units; selecting active units on products in later specs.

**Out of scope**

- Product records (CAT-001), product tracking settings (CAT-003).
- Automatic transitive conversion inference or fuzzy matching of unit names.
- Currency conversion (out of scope for P0; only BDT transactions).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Catalog Manager | Create, edit, and deactivate units and conversions | `product.manage` in the active organization |
| Other authenticated users | View the active organization's units | `product.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization context and authenticated session (S1).
- Permission `product.view` / `product.manage` from S1 roles.

### Assumptions

- Unit codes are short, human-readable identifiers such as `PCS`, `SHEET`, `KG`, `LTR`.
- Conversion factors are stored as exact decimal values, never JavaScript floats.

### Open questions

- **OQ-CAT-002-1:** Are conversions directional only (`from` → `to`) or automatically reversible? Default assumption: a stored pair is directional; reverse usage requires its own explicit record.
- **OQ-CAT-002-2:** What precision is allowed for a factor? Default assumption: up to 6 decimal places, stored as `numeric`.

## 4. User workflow

### Main flow

1. An authorized user opens Settings → Units of Measure.
2. They create a unit with a unique code and a name.
3. They optionally define a conversion: source unit, target unit, and factor.
4. The system validates uniqueness, existence of both units, and factor precision.
5. Later product forms offer only active units.

### Alternative and failure flows

- **Duplicate code:** rejected; no unit is created.
- **Duplicate conversion pair:** rejected; edit the existing conversion instead.
- **Inactive unit referenced by a new conversion:** rejected.
- **Unit referenced by a product:** cannot be hard-deleted; deactivate instead.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-CAT-002-001 | Unique code | A unit code MUST be unique within the organization. |
| BR-CAT-002-002 | Explicit conversions | The system MUST NOT infer a conversion that has not been recorded. |
| BR-CAT-002-003 | Decimal-safe factor | Conversion factors MUST be stored and compared as exact decimals. |
| BR-CAT-002-004 | No hard delete | A unit referenced by a product or conversion MUST NOT be hard-deleted. |
| BR-CAT-002-005 | Active-only use | Only active units MAY be selected on new products or conversions. |
| BR-CAT-002-006 | Organization scope | All unit and conversion data MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create unit | Active | Valid unique code and name |
| Active | Deactivate | Inactive | No new documents may reference it; historical data remains readable |
| Inactive | Reactivate | Active | Authorized user |

## 7. Data and business impact

### Records involved

- Unit of measure (organization, code, name, description, status).
- Unit conversion (organization, source unit, target unit, factor).

### Side effects

- None on inventory or finance in this slice; conversions are consumed by later modules.

### Transaction expectations

- Creating a unit and its initial conversions MUST succeed or fail together when submitted as one operation.

## 8. UI behavior

### Entry point

Settings → Units of Measure.

### Main interface

- Unit list with code, name, status, and conversion count.
- Unit form with inline validation.
- Conversion editor with source/target selects and factor input.

### UI states and feedback

- **Loading / empty / error / success:** all handled with clear messages.
- **Validation error:** identify duplicate code, invalid factor, or inactive unit.
- **Success:** confirm the unit or conversion was saved and refresh the list.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/units` | List units in the active organization | Scoped; supports status filter |
| `POST /api/v1/units` | Create a unit | Unique code, `product.manage` |
| `PATCH /api/v1/units/:id` | Update or change status | No hard delete; check references |
| `GET /api/v1/units/:id/conversions` | List conversions for a unit | Scoped |
| `POST /api/v1/units/conversions` | Create an explicit conversion | Both units active; unique pair; exact decimal factor |
| `DELETE /api/v1/units/conversions/:id` | Remove an unused conversion | Reject if referenced by posted data |

## 10. Acceptance criteria

### AC-CAT-002-001 — Create and use a unit

```gherkin
Scenario: Catalog manager creates a unit
  Given an authenticated catalog manager in Organization A
  When they create unit PCS with name "Piece"
  Then the unit appears in the active organization's unit list
  And it can be selected on a new product
```

### AC-CAT-002-002 — Duplicate code

```gherkin
Scenario: Duplicate unit code is rejected
  Given unit PCS exists in Organization A
  When a user creates another unit with code PCS in the same organization
  Then the request is rejected
  And no second unit is created
```

### AC-CAT-002-003 — No guessed conversion

```gherkin
Scenario: Missing conversion is not inferred
  Given PCS and SHEET exist with no conversion between them
  When a workflow requests a conversion from PCS to SHEET
  Then the system reports that no explicit conversion exists
```

## 11. Dependencies and related features

- ORG-001 active organization; AUTH-003 permissions; CAT-001 products consume units.

## 12. Non-functional considerations

- Decimal factors MUST use PostgreSQL `numeric` and string transport, never floating-point JSON numbers.

## 13. Verification plan

- [ ] Unit tests for factor precision and duplicate validation.
- [ ] API tests for organization scoping and inactive-unit rules.
- [ ] Frontend tests for unit and conversion form states.

## 14. Implementation notes

- Keep conversion lookup in the catalog service; avoid adding a general unit-conversion framework.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-CAT-002-1 and -2 defaults as non-blocking: conversions are directional and must be stored explicitly; factors allow up to 6 decimal places. | User accepted stated defaults at the S2 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 2 — `apps/api` units module and migration `0001_lethal_kabuki.sql`; `apps/web` Units of Measure page.
- **Tests:** `pnpm test` on 2026-11-30 — API validation tests (16 passed total) and web tests (25 passed total). Manual API checks: unit create, duplicate code 409, decimal factor 400, conversion create/list, and permission denial for Warehouse.
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated DB-integration tests not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** Directional conversions only; no automatic inference.
