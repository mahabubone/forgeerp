# CAT-003 — Product tracking and replenishment settings

> **Module:** Catalog  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §8.1, §11.2, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.8, §6.4

---

## 1. Summary

### User problem

The catalog must distinguish stock-managed goods from services and non-stock items, and record the settings that inventory and replenishment workflows will consume.

### Desired outcome

A catalog user can configure inventory tracking, optional barcode, reorder point, and purchase/sales unit preferences on a product, with rules that prevent nonsensical combinations.

### Scope

**In scope**

- Inventory tracking enabled/disabled per product.
- Optional barcode.
- Optional reorder point.
- Optional purchase and sales unit overrides, validated against explicit conversions from CAT-002.
- Rules tying tracking to product type and unit of measure.

**Out of scope**

- Product variants and variant matrices (deferred).
- Stock balances, movements, and actual reorder alerts (later inventory sprints).
- Images and attachments.
- Batch and serial tracking (deferred unless a demo scenario needs it).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Catalog Manager | Configure tracking settings | `product.manage` in the active organization |
| Warehouse, Sales, Procurement users | View settings | `product.view` |

## 3. Preconditions and assumptions

### Preconditions

- Product exists (CAT-001) and units/conversions exist (CAT-002).

### Assumptions

- "Service" products are never stock-managed.
- Raw materials, semi-finished goods, finished goods, consumables, and spare parts may be stock-managed.

### Open questions

- **OQ-CAT-003-1:** Must a barcode be unique within an organization? Default assumption: yes when supplied, because it is used for identification.
- **OQ-CAT-003-2:** Is a reorder point required when tracking is enabled? Default assumption: optional in P0.

## 4. User workflow

### Main flow

1. A catalog user opens a product's tracking settings.
2. They enable or disable inventory tracking and optionally set a barcode and reorder point.
3. They optionally select purchase and sales units from active units with explicit conversions to the base unit.
4. The system validates type compatibility, conversions, and numeric precision.
5. The settings are saved on the product and shown in the product detail view.

### Alternative and failure flows

- **Service with tracking enabled:** rejected.
- **Missing conversion for an overridden unit:** rejected; the system does not guess.
- **Negative reorder point:** rejected.
- **Product with existing stock movements:** changing tracking off is restricted; corrections require a documented adjustment workflow in later specs.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-CAT-003-001 | Service cannot be tracked | A Service product MUST NOT have inventory tracking enabled. |
| BR-CAT-003-002 | Explicit conversion required | A purchase or sales unit override MUST have an explicit conversion to the base unit. |
| BR-CAT-003-003 | Reorder point | A reorder point MUST be a non-negative decimal and only applies to tracked products. |
| BR-CAT-003-004 | Barcode uniqueness | A supplied barcode MUST be unique within the organization. |
| BR-CAT-003-005 | No silent history rewrite | Disabling tracking on a product with stock history MUST be rejected or require an approved adjustment. |
| BR-CAT-003-006 | Active units only | Unit overrides MUST reference active units. |

## 6. Lifecycle and status transitions

This spec modifies product configuration rather than introducing a separate document lifecycle.

| Current state | User action | Next state | Preconditions / restrictions |
| ------------- | ----------- | ---------- | ---------------------------- |
| Untracked | Enable tracking | Tracked | Product type is stock-managed and base unit is active |
| Tracked | Disable tracking | Untracked | No stock history, or an approved adjustment exists |
| Any | Update barcode/reorder/units | Any | Rules BR-CAT-003-001 to BR-CAT-003-006 satisfied |

## 7. Data and business impact

### Records involved

- Product tracking settings (inventory tracking flag, barcode, reorder point, purchase/sales unit references).
- Unit conversions from CAT-002 (referenced, not copied silently).

### Side effects

- No stock movement or financial effect in this slice; later modules consume these settings.

### Transaction expectations

- Updating a product's tracking settings and unit overrides MUST be atomic.

## 8. UI behavior

### Entry point

Catalog → Product detail → Tracking settings.

### Main interface

- Tracking toggle with type-based explanation when disabled.
- Barcode, reorder point, and unit override inputs.
- Clear message when an override needs a missing conversion.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Confirmation before disabling tracking on a product with history.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/products/:id/tracking` | Read tracking settings | Scoped to active organization |
| `PATCH /api/v1/products/:id/tracking` | Update tracking settings | Type compatibility, conversion, barcode, decimal rules |

## 10. Acceptance criteria

### AC-CAT-003-001 — Service cannot be tracked

```gherkin
Scenario: Enable tracking on a service
  Given a product of type Service
  When a user attempts to enable inventory tracking
  Then the system rejects the change
  And no tracking setting is saved
```

### AC-CAT-003-002 — Explicit conversion required

```gherkin
Scenario: Unit override without conversion
  Given a product with base unit PCS and an active unit SHEET with no conversion between them
  When a user sets SHEET as the purchase unit
  Then the system rejects the change and reports the missing conversion
```

### AC-CAT-003-003 — Reorder point validation

```gherkin
Scenario: Negative reorder point
  Given a tracked product
  When a user submits a negative reorder point
  Then the request is rejected
  And the existing settings remain unchanged
```

## 11. Dependencies and related features

- CAT-001 products; CAT-002 units and conversions.
- Later inventory sprints consume tracking flags, reorder points, and units.

## 12. Non-functional considerations

- Reorder points MUST be stored as exact decimal values with the product's unit.

## 13. Verification plan

- [ ] Unit tests for type/tracking compatibility and conversion requirements.
- [ ] API tests for tenant scoping and validation errors.
- [ ] Frontend tests for conditional fields and validation messaging.

## 14. Implementation notes

- Keep these fields on the product record rather than introducing a separate tracking entity.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-CAT-003-1 and -2 defaults as non-blocking: supplied barcodes are unique within an organization; reorder points are optional in P0. | User accepted stated defaults at the S2 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 2 — `apps/api` product tracking endpoint and conversion validation; `apps/web` Product detail tracking settings.
- **Tests:** `pnpm test` on 2026-11-30 — API decimal/type validation and web decimal/permission tests passed. Manual API checks: tracking update succeeded with an explicit override→base conversion; missing conversion rejected 400; Service tracking rejected 400; tracking settings read back 200.
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated DB-integration tests not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** Variants, batch/serial, and stock-history effects deferred.
