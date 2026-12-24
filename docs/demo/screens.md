# ForgeERP — Demo Screen Index

> Captured from seeded **Northstar Furniture Works** data at 1440×900 using `admin@forgerp.local`.  
> Regenerate with `pnpm demo:screens` (API on `:3000`, web on `:5173`).  
> Full deployment and demo scripts: [`README.md`](./README.md).

---

## Public showcase

### 0. Public landing page

![Public landing page](screenshots/27-public-landing.png)

**Open:** `http://localhost:5173/` while signed out  
**Show:** Product positioning, connected workflow, real app captures, engineering highlights, integration simulation and demo safety notice.
**Next:** Follow “Explore live demo” to `/demo` to start an isolated workspace (or `/features` and `/architecture` for the portfolio pages).

## Sign-in & overview

### 1. Login

![Login screen](screenshots/01-login.png)

**Open:** `http://localhost:5173/login`  
**Say:** “One sign-in for every module; permissions come from the user’s organization roles.”  
**Try:** sign in as `viewer@forgerp.local` to show a read-only landing experience.

### 2. Overview

![Overview dashboard](screenshots/02-overview.png)

**Open:** Overview  
**Say:** “Business KPIs come from posted records: sales value, inventory valuation, receivables, and open orders. Each card links to its report.”  
**Highlight:** 2 sales orders, 1 purchase order, 1 work order, and 2 posted invoices (one open for simulated payment); counts come from seeded records and change as the demo is used.

## Catalog & partners

### 3. Products

![Products](screenshots/03-products.png)

**Open:** Catalog → Products  
**Say:** “Products carry valuation method, units, and product type; they are referenced by every downstream document.”

### 4. Customers

![Customers](screenshots/04-customers.png)

**Open:** Business Partners → Customers  
**Say:** “Customer master data drives quotations, orders, deliveries, invoices, and receivables.”

### 5. Suppliers

![Suppliers](screenshots/05-suppliers.png)

**Open:** Business Partners → Suppliers  
**Say:** “The same partner model handles suppliers for requisitions, purchase orders, receipts, and bills.”

## Inventory

### 6. Stock Overview

![Stock overview](screenshots/06-stock-overview.png)

**Open:** Inventory → Stock Overview  
**Say:** “On-hand, reserved, and available quantities are shown separately — reservations never silently reduce physical stock.”

### 7. Reservations

![Reservations](screenshots/07-reservations.png)

**Open:** Inventory → Reservations  
**Say:** “Sales orders reserve stock; cancellation or release restores availability and produces a traceable movement.”

## Procurement

### 8. Purchase Orders

![Purchase orders](screenshots/08-purchase-orders.png)

**Open:** Procurement → Purchase Orders  
**Say:** “Purchase orders move through explicit states: draft, approved, sent, received, closed. No generic status patch bypasses the workflow.”

### 9. Goods Receipts

![Goods receipts](screenshots/09-goods-receipts.png)

**Open:** Procurement → Goods Receipts  
**Say:** “Receipts create inventory movements and can be linked to supplier bills for three-way matching.”

### 10. Supplier Bills

![Supplier bills](screenshots/10-supplier-bills.png)

**Open:** Procurement → Supplier Bills  
**Say:** “Bills are posted to accounting and tracked as payables; variances must be acknowledged before posting.”

## Manufacturing

### 11. Bills of Materials

![Bills of materials](screenshots/11-boms.png)

**Open:** Manufacturing → Bills of Materials  
**Say:** “A BOM defines the material inputs for a finished product and must be activated before production use.”

### 12. Work Orders

![Work orders](screenshots/12-work-orders.png)

**Open:** Manufacturing → Work Orders  
**Say:** “Work orders issue materials, record output, and calculate production cost; each step has its own document and stock movement.”

## Sales

### 13. Sales Orders

![Sales orders](screenshots/13-sales-orders.png)

**Open:** Sales → Sales Orders  
**Say:** “Orders reserve inventory and can be delivered and invoiced; quantities and prices stay decimal-exact.”

### 14. Deliveries

![Deliveries](screenshots/14-deliveries.png)

**Open:** Sales → Deliveries  
**Say:** “Delivery posts the stock reduction and is the source document for customer invoicing.”

## Finance

### 15. Invoices & Payments

![Invoices and payments](screenshots/15-invoices-payments.png)

**Open:** Finance → Invoices & Payments  
**Say:** “Invoices are posted from deliveries; receipts are allocated against them. Print / PDF uses the browser print dialog.”

### 16. Journals

![Journals](screenshots/16-journals.png)

**Open:** Finance → Journals  
**Say:** “Posted documents create balanced journals. Reversals are explicit documents — posted entries are never silently edited.”

### 17. Finance Reports

![Finance reports](screenshots/17-finance-reports.png)

**Open:** Finance → Reports  
**Say:** “Trial balance, P&L, balance sheet, general ledger, and inventory valuation all read the same posted ledger.”

### 18. Cash Flow

![Cash flow](screenshots/18-cash-flow.png)

**Open:** Finance → Cash Flow  
**Say:** “Cash flow classifies posted cash-bank movements by period.”

## Extended modules

### 19. Customer 360

![Customer 360](screenshots/19-customer-360.png)

**Open:** CRM → Customer 360  
**Say:** “Contacts and activities give sales context alongside the transactional record.”

### 20. Employees

![Employees](screenshots/20-employees.png)

**Open:** HRM → Employees  
**Say:** “Employee master data is available for operational context. Payroll and statutory payroll returns are not implemented.”

### 21. Fixed Assets

![Fixed assets](screenshots/21-fixed-assets.png)

**Open:** Assets → Fixed Assets  
**Say:** “Assets carry cost and depreciation data; no tax-depreciation engine is claimed.”

### 22. Consolidation

![Consolidation](screenshots/22-consolidation.png)

**Open:** Treasury → Consolidation  
**Say:** “Group consolidation is available from member organizations. Bank feeds and cash pooling are deferred.”

### 23. Statutory Drafts

![Statutory drafts](screenshots/23-statutory-drafts.png)

**Open:** Compliance → Statutory Drafts  
**Say:** “These are draft working papers from posted journals with internal review and evidence. The product does not file returns or claim compliance.”

## System & traceability

### 24. Notifications

![Notifications](screenshots/24-notifications.png)

**Open:** Notifications  
**Say:** “Business events create in-app notifications; email delivery and scheduled digests use the configured SMTP transport.”

### 25. Audit History

![Audit history](screenshots/25-audit-history.png)

**Open:** Audit History  
**Say:** “Actions are attributed to a user and linked to the source entity — this is the traceability story for reviewers.”

### 26. Email Settings

![Email settings](screenshots/26-email-settings.png)

**Open:** Settings → Email  
**Say:** “Administrators can see the redacted provider configuration, test delivery, inspect the delivery log, and resend a verification link.”
