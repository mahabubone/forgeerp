# EP-04 — Warehouses, Stock, and Reservations

- **Duration target:** 10–12 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episodes:** EP-02, EP-03
- **Client persona:** warehouse manager / inventory controller

## 1. Client outcome

A client can read stock by warehouse, distinguish on-hand from available quantity, follow stock movements, and see reservations.

## 2. Expected demo-tenant state

Seeded stock with warehouses `RAW` and `FG`. Snapshot: `snapshot-EP-04.dump`. No saves on camera.

## 3. Screens

- [Stock Overview](../../screens.md#6-stock-overview) — `screenshots/06-stock-overview.png`
- [Reservations](../../screens.md#7-reservations) — `screenshots/07-reservations.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as `warehouse@forgerp.local` | Overview with inventory KPI | “Let's look at stock as a warehouse user.” |
| 2 | Inventory → Stock Overview | Table with Product, Warehouse, On-hand, Incoming, Reserved, Available | “On-hand, incoming, reserved, and available are deliberately separate.” |
| 3 | Filter by a product or warehouse | Filtered stock rows | “Filtering helps a picker focus on one item and location.” |
| 4 | Point at a row with reserved quantity | Reserved < on-hand | “Reserved stock is promised to an order but still physically on hand.” |
| 5 | Inventory → Stock Movements | Movement list with types and references | “Every stock change has a movement record and source document.” |
| 6 | Inventory → Reservations | Reservation list with status | “Sales orders create reservations; release restores availability.” |
| 7 | Open a transfer form but do not save | Source/destination fields | “Transfers move stock between warehouses with paired movements.” |
| 8 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “Available stock is what you can promise; on-hand is what physically exists.”
- “Movements make inventory traceable back to receipts, issues, and orders.”
- “Reservations prevent double-promising the same stock.”

## 6. Must-say caveats

Standard caveat card. No episode-specific additions.

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| Stock table is empty | Confirm the active organization and restore the snapshot |
| Viewer persona is used by mistake | Sign in as the warehouse user for this workflow |

## 8. Reset instructions

No saves expected. Restore `snapshot-EP-04.dump` if a movement or transfer was accidentally posted.

## 9. Assets to capture

- [ ] Stock Overview screenshot showing the quantity columns
- [ ] Stock Movements screenshot
- [ ] Reservations screenshot

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Stock overview and quantity columns
02:30 Filtering stock
03:45 Stock movements and traceability
05:30 Reservations
07:45 Transfers (form only)
09:30 Recap and next episode
10:00 Scope notes
```
