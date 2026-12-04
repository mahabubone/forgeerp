# EP-03 — Manage Customers and Suppliers

- **Duration target:** 8–10 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episode:** EP-02
- **Client persona:** sales and procurement coordinator

## 1. Client outcome

A client can maintain customers and suppliers and understand how partner records feed orders, receipts, bills, and receivables.

## 2. Expected demo-tenant state

Seeded customers and suppliers. Snapshot: `snapshot-EP-03.dump`. Open forms for demonstration only; do not save.

## 3. Screens

- [Customers](../../screens.md#4-customers) — `screenshots/04-customers.png`
- [Suppliers](../../screens.md#5-suppliers) — `screenshots/05-suppliers.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “Next we set up the people and companies we transact with.” |
| 2 | Business Partners → Customers | Customer list including Demo Customer | “Customers drive quotations, orders, deliveries, and invoices.” |
| 3 | Open a customer record | Contact and address fields | “Addresses and payment terms are kept on the partner, not retyped per document.” |
| 4 | Business Partners → Suppliers | Supplier list including Demo Supplier | “Suppliers drive requisitions, purchase orders, receipts, and bills.” |
| 5 | Open a supplier record | Supplier fields | “The same partner model works for both sides of the business.” |
| 6 | Open a new partner form; do not save | Form fields visible | “Adding a partner is a single form; we won't change demo data.” |
| 7 | Return to Overview | KPIs unchanged | “Partner setup is the bridge between master data and daily transactions.” |
| 8 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “A partner record is shared by every document for that customer or supplier.”
- “Customer balances and supplier payables are calculated from posted documents.”
- “Later we will see how a customer 360 view adds contacts and activities.”

## 6. Must-say caveats

Standard caveat card. No episode-specific additions.

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| A partner is accidentally created | Restore `snapshot-EP-03.dump` |
| Demo Customer is missing | Restore the seeded snapshot |

## 8. Reset instructions

Restore `snapshot-EP-03.dump` if any record was saved.

## 9. Assets to capture

- [ ] Customers screenshot
- [ ] Suppliers screenshot
- [ ] Partner detail screenshot

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Customers
02:30 Customer detail and terms
04:00 Suppliers
05:30 Creating a partner
07:30 Recap and next episode
08:00 Scope notes
```
