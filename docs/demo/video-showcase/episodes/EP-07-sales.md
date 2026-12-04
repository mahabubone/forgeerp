# EP-07 — Sales: Quote to Delivery

- **Duration target:** 12–15 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episodes:** EP-03, EP-04
- **Client persona:** sales coordinator

## 1. Client outcome

A client can create a sales order, move it through submit/approve/confirm, reject an over-delivery, and post a valid delivery that reduces stock.

## 2. Expected demo-tenant state

Customer `DEMO-CUST`, product `DEMO-DESK`, warehouse `RAW` with available stock. Snapshot: `snapshot-EP-07.dump`.

## 3. Screens

- [Sales Orders](../../screens.md#13-sales-orders) — `screenshots/13-sales-orders.png`
- [Deliveries](../../screens.md#14-deliveries) — `screenshots/14-deliveries.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “We'll follow a customer order through to delivery.” |
| 2 | Sales → Quotations (brief) | Quotation list | “A quotation can precede the order; here we go straight to the order.” |
| 3 | Sales → Sales Orders; create order: Customer `DEMO-CUST`, Warehouse `RAW`, Product `DEMO-DESK`, Quantity `1`, Unit price `175` | New sales order number | “The order reserves stock when confirmed.” |
| 4 | Open order → Submit → Approve → Confirm | Buttons advance in order | “Each transition is explicit and auditable.” |
| 5 | Inventory → Stock Overview before delivery | Reserved quantity visible | “Notice the reserved column — stock is promised but still on hand.” |
| 6 | Back on order: Order line, Delivery quantity `99` → Create delivery | Error: exceeds remaining order quantity | “You cannot deliver more than the order allows.” |
| 7 | Delivery quantity `1` → Create delivery | Delivery draft appears | “A delivery document is created from the order line.” |
| 8 | Sales → Deliveries → Post the new delivery | Delivery posted, stock reduced | “Posting the delivery produces the stock movement and enables invoicing.” |
| 9 | Inventory → Stock Overview after delivery | Available quantity changed | “On-hand and available both reflect the fulfilled order.” |
| 10 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “Sales orders reserve stock; deliveries consume it.”
- “Over-delivery is blocked to keep orders and inventory consistent.”
- “The posted delivery is the source document for the customer invoice.”

## 6. Must-say caveats

Standard caveat card. Add the foreign-currency note only if a currency other than BDT appears on screen: “Foreign-currency receipts and payments must remain unallocated.”

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| Delivery quantity error does not appear | Confirm the order was confirmed, then re-run with `99` |
| Stock not reserved | Confirm the order status is Confirmed |
| Delivery cannot be posted | Restore `snapshot-EP-07.dump` |

## 8. Reset instructions

Restore `snapshot-EP-07.dump` after recording.

## 9. Assets to capture

- [ ] Sales order with status Confirmed
- [ ] Over-delivery error
- [ ] Posted delivery row
- [ ] Stock overview before/after screenshot

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Quotation context and sales order
02:00 Submit, approve, confirm
03:30 Reservation check in stock
04:45 Over-delivery guard
06:30 Creating and posting delivery
08:45 Stock effect
10:30 Recap and next episode
11:00 Scope notes
```
