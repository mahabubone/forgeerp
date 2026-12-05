# EP-08 — Finance: Invoice, Receipt, and Reports

- **Duration target:** 12–15 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episodes:** EP-05, EP-07
- **Client persona:** accountant / finance manager

## 1. Client outcome

A client can invoice a posted delivery, allocate a customer receipt, post both documents, and inspect the resulting journals and financial reports.

## 2. Expected demo-tenant state

Posted delivery from EP-07 exists; open accounting period for the current month. Snapshot: `snapshot-EP-08.dump`.

## 3. Screens

- [Invoices & Payments](../../screens.md#15-invoices-payments) — `screenshots/15-invoices-payments.png`
- [Journals](../../screens.md#16-journals) — `screenshots/16-journals.png`
- [Finance Reports](../../screens.md#17-finance-reports) — `screenshots/17-finance-reports.png`
- [Cash Flow](../../screens.md#18-cash-flow) — `screenshots/18-cash-flow.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “Now we follow the financial effect of the delivery.” |
| 2 | Finance → Invoices & Payments → Invoices | Customer, Delivered, Line, Quantity `1`, Unit price `175` | “The invoice is created from the delivered line.” |
| 3 | Create invoice → Post | New `INV-` number in POSTED status | “Posting creates the receivable and journal entries.” |
| 4 | Print / PDF button | Browser print dialog | “Printing uses the browser's print/save-as-PDF flow.” |
| 5 | Switch to Receipts tab; Customer `DEMO-CUST`, Amount `175`, Cash account `CASH`, Allocate to the invoice | Allocation visible | “Receipts are allocated to a specific invoice.” |
| 6 | Create receipt → Post | `RCP-` number in POSTED status | “Posting clears the allocated receivable and records cash.” |
| 7 | Finance → Journals | Journal lines for invoice and receipt | “Every posted document creates balanced double-entry lines.” |
| 8 | Finance → Finance Reports → Trial balance / P&L | Report totals | “Reports read the same posted ledger — no separate numbers.” |
| 9 | Finance → Cash Flow | Classified cash movements | “Cash flow classifies posted bank/cash activity by period.” |
| 10 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “Invoices and receipts are posted documents; they are not editable status labels.”
- “Journals show the accounting effect behind the business document.”
- “Reports and dashboards derive from the same ledger.”

## 6. Must-say caveats

Standard caveat card. Add: “Foreign-currency receipts and payments must remain unallocated; second-currency allocation is deliberately rejected.”

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| No delivered line to invoice | Re-run EP-07 delivery from the snapshot |
| Receipt tab has no invoice to allocate | Confirm the invoice was posted first |
| Report totals look wrong | Confirm the accounting period is open and documents are posted |

## 8. Reset instructions

Restore `snapshot-EP-08.dump`. Record the generated invoice/receipt numbers in the tracker notes.

## 9. Assets to capture

- [ ] Posted invoice row with number
- [ ] Posted receipt row with number
- [ ] Journal lines screenshot
- [ ] Report totals screenshot

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Creating the customer invoice
02:00 Posting and Print/PDF
03:15 Recording and allocating a receipt
05:00 Journals behind the documents
07:00 Trial balance and P&L
09:15 Cash flow
11:00 Recap and next episode
11:30 Scope notes
```
