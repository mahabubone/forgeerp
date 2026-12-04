# EP-05 — Procurement: Request to Bill

- **Duration target:** 12–15 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episode:** EP-04
- **Client persona:** procurement officer

## 1. Client outcome

A client can raise a purchase requisition/order, approve it, receive goods against it, and post the supplier bill — with over-receipt rejected.

## 2. Expected demo-tenant state

Open accounting period for the current month already exists (seeded). Warehouse `RAW`, supplier `DEMO-SUP`, product `DEMO-BOARD` available. Snapshot: `snapshot-EP-05.dump`.

## 3. Screens

- [Purchase Orders](../../screens.md#8-purchase-orders) — `screenshots/08-purchase-orders.png`
- [Goods Receipts](../../screens.md#9-goods-receipts) — `screenshots/09-goods-receipts.png`
- [Supplier Bills](../../screens.md#10-supplier-bills) — `screenshots/10-supplier-bills.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “We'll follow one purchase from order to bill.” |
| 2 | Procurement → Requisitions (brief) | Requisition list | “A request can start the process before a formal order.” |
| 3 | Procurement → Purchase Orders | Order list and create form | “Choose supplier, warehouse, product, quantity, and price.” |
| 4 | Create order: Supplier `DEMO-SUP`, Warehouse `RAW`, Product `DEMO-BOARD`, Quantity `20`, Unit price `10` | New PO number appears | “The order gets its own number and starts as a draft.” |
| 5 | Open the new PO → Submit → Approve → Mark sent | Buttons advance in order | “States are explicit; you cannot skip approval.” |
| 6 | Procurement → Goods Receipts; select the PO and line | Receipt form | “Receiving is tied to the approved order line.” |
| 7 | Enter received `999.000001`, accepted `999`, rejected `0.000001`; Post | Error: exceeds remaining order quantity | “Over-receipt is rejected by the system, not by policy alone.” |
| 8 | Enter received `20`, accepted `19.999999`, rejected `0.000001`; Post | Receipt posts, stock increases | “A valid receipt creates traceable inventory movements.” |
| 9 | Supplier Bills: create a bill from the receipt, then Post | Posted bill, payable recorded | “Supplier bills are posted to accounting and tracked as payables.” |
| 10 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “Purchase orders move through draft, submitted, approved, sent, received, and closed.”
- “Receipts are checked against the order so we cannot over-receive.”
- “Posting the bill creates the accounting effect, not just a status change.”

## 6. Must-say caveats

Standard caveat card. No episode-specific additions.

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| Posting period missing | Open it on Finance → Accounts before recording (internal prep) |
| Over-receipt unexpectedly succeeds | Stop, restore snapshot, redo with exact values |
| Bill cannot be created | Confirm the receipt was posted first |

## 8. Reset instructions

Restore `snapshot-EP-05.dump`. Note the generated PO/receipt/bill numbers in the tracker notes if the episode is edited later.

## 9. Assets to capture

- [ ] PO list with new number
- [ ] Over-receipt error message
- [ ] Posted receipt
- [ ] Posted supplier bill

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Requisition to purchase order
02:00 Submit, approve, mark sent
04:00 Goods receipt and over-receipt guard
07:00 Posting a valid receipt
09:00 Supplier bill and payable
11:30 Recap and next episode
12:00 Scope notes
```
