# EP-02 — Set Up Your Catalog

- **Duration target:** 8–10 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episode:** EP-01
- **Client persona:** catalog manager / operations admin

## 1. Client outcome

A client can define products, units, and categories that every later document will reference.

## 2. Expected demo-tenant state

Seeded catalog with demo products. Snapshot: `snapshot-EP-02.dump`. Do not save new records on camera; open forms for demonstration only.

## 3. Screens

- [Products](../../screens.md#3-products) — `screenshots/03-products.png`
- Categories and Units are reachable from the same Catalog navigation group.

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, then sign in as admin | Overview | “Now we define what the business buys, makes, and sells.” |
| 2 | Catalog → Products | Product list with codes and types | “Every product has a code, type, and valuation method.” |
| 3 | Open one product detail | Product fields visible | “Units, costing, and status are set here and followed downstream.” |
| 4 | Catalog → Categories | Category list | “Categories group products for reporting and filtering.” |
| 5 | Catalog → Units | Unit list and conversions | “Units and conversions keep quantities exact across documents.” |
| 6 | Open the unit form but do not save | Form with code/name fields | “Creating a unit takes seconds; we won't change the demo data here.” |
| 7 | Return to Products | List unchanged | “The catalog is the foundation for stock, purchasing, and sales.” |
| 8 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “Products are the common language across procurement, manufacturing, and sales.”
- “Units and conversions are configured once, then reused.”
- “Historical documents keep their product reference even if a product is later deactivated.”

## 6. Must-say caveats

Standard caveat card. No episode-specific additions.

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| A form is accidentally saved | Restore `snapshot-EP-02.dump` before continuing |
| Product list looks empty | Confirm the active organization is Northstar Furniture Works |

## 8. Reset instructions

No saves expected. If anything was saved, restore `snapshot-EP-02.dump`.

## 9. Assets to capture

- [ ] Products screenshot
- [ ] Product detail screenshot
- [ ] Units form screenshot (no save)

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Product catalog
02:30 Product detail and valuation
04:00 Categories
05:30 Units and conversions
07:30 Recap and next episode
08:00 Scope notes
```
