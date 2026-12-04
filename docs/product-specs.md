````markdown
# ForgeERP — Product Specifications

> **Document:** Product Requirements & Functional Specification  
> **Product:** ForgeERP _(working name)_  
> **Version:** 1.0  
> **Status:** Proposed baseline  
> **Last updated:** 29 November 2026  
> **Primary market:** Bangladesh-first, adaptable for other markets  
> **Product type:** Web-based, modular ERP for manufacturing and trading businesses  
> **Reference product:** [BASE ERP by Bravosoft](https://bravosoftltd.com/base-erp/)

---

## 1. Purpose of This Document

This document defines **what ForgeERP should do, who it serves, and how its business workflows should behave**. It is the product-level source of truth for feature scope and acceptance.

It is intentionally separate from the technical architecture and implementation plan. The approved implementation baseline is a straightforward monolithic application using NestJS REST APIs, React with TanStack, Drizzle ORM, PostgreSQL, and a pnpm/Turborepo workspace. Those implementation choices should support this product specification rather than dictate unnecessary product complexity.

### 1.1 How to use this specification

- Product decisions and scope are recorded here.
- Each module's detailed implementation requirements can be expanded into a module specification when that module is scheduled.
- Business rules in this document must be reflected in validation, workflows, and tests.
- A feature is not complete merely because its screens and CRUD endpoints exist; its business workflow must work end to end.
- Any material change to scope, terminology, or business behavior must be reflected in this document or an associated decision record.

### 1.2 Requirement language

- **MUST**: required for the stated release.
- **SHOULD**: expected unless there is a documented reason to defer it.
- **MAY**: optional or future enhancement.
- **P0**: required for the first complete product release.
- **P1**: planned after the core release.
- **P2**: later enhancement; not part of the initial delivery commitment.

---

## 2. Product Overview

### 2.1 Product vision

ForgeERP is a practical business management platform that connects sales, purchasing, inventory, manufacturing, and finance in one application. It gives business owners and operational teams a consistent view of orders, materials, production, deliveries, payments, and financial results.

The first version focuses on a manufacturing business—particularly a furniture, fabrication, assembly, or similar manufacturer—with supporting trading workflows. It should model real business transactions rather than present disconnected data-entry screens.

### 2.2 Problem statement

Small and medium-sized businesses often run different parts of their operations through spreadsheets, messaging applications, paper documents, and disconnected software. This leads to:

- Stock figures that do not match physical inventory.
- Purchase decisions made without reliable material requirements.
- Production delays caused by unavailable materials.
- Unclear work-in-progress and finished-goods quantities.
- Sales commitments made without checking stock or production capacity.
- Supplier bills and customer invoices that are difficult to reconcile.
- Financial reports that require manual consolidation.
- Weak traceability when a transaction is corrected or disputed.

ForgeERP aims to provide a shared operational record from which teams can work and management can make decisions.

### 2.3 Product promise

A user should be able to trace a representative business cycle:

**Purchase raw materials → receive stock → plan production → consume materials → receive finished goods → sell and deliver products → invoice the customer → record payment → review financial results.**

Each step should update the relevant business records without requiring the same transaction to be re-entered in multiple departments.

### 2.4 Product positioning

ForgeERP is a focused, manufacturing-first ERP for small and medium-sized businesses. It is not intended to reproduce every feature of a large enterprise ERP suite in its first release.

Its differentiators should be:

1. Connected workflows across procurement, inventory, manufacturing, sales, and finance.
2. Clear, understandable business documents and transaction history.
3. Reliable stock and financial records.
4. A consistent, efficient interface for operational users.
5. Practical configuration without requiring consultants for ordinary setup.

### 2.5 Reference scope

The BASE ERP reference describes an integrated business platform covering production, inventory, accounting, HR/workforce, sales and purchasing, supply chain, CRM, and asset management, with particular relevance to manufacturing and furniture businesses. ForgeERP uses that breadth as product inspiration, but defines its own scope, priorities, data model, workflows, and release plan. It does not claim feature parity with BASE ERP.

---

## 3. Goals, Success Measures, and Non-Goals

### 3.1 Product goals

| ID   | Goal                                      | Evidence of success                                                                                                         |
| ---- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| G-01 | Connect core business operations          | A complete procure-to-produce-to-sell workflow can be executed in the application.                                          |
| G-02 | Improve inventory reliability             | Users can inspect stock by product and warehouse and trace each balance to movements.                                       |
| G-03 | Make production traceable                 | A work order shows its BOM revision, required materials, issues, consumption, output, and status.                           |
| G-04 | Connect operations to finance             | Posted sales, purchases, payments, and inventory-related transactions can be traced to accounting entries where applicable. |
| G-05 | Support controlled collaboration          | Users have roles and permissions appropriate to their responsibilities.                                                     |
| G-06 | Make the product usable                   | Common tasks can be completed through consistent forms, tables, filters, and document views.                                |
| G-07 | Demonstrate practical engineering quality | Important business rules have automated tests and the product has realistic demo data and documentation.                    |

### 3.2 Initial success measures

These are acceptance targets for the portfolio release, not claims about a live commercial deployment.

- A demo organization can be configured without editing database records manually.
- A user can create and receive a purchase order and see the stock increase.
- A production work order can consume raw materials and create finished goods.
- A sales order can reserve and deliver stock, generate an invoice, and record a payment.
- Financial statements and trial balance are derived from posted journal entries.
- Users with restricted roles cannot perform unauthorized actions through either the UI or API.
- Critical inventory and finance workflows have automated end-to-end tests.
- A reviewer can follow the product's main workflows using a seeded demo tenant.

### 3.3 Non-goals for the first release

The first release will not attempt to provide:

- A full enterprise-grade suite for every industry.
- Microservices, distributed deployment, Kubernetes, or service-mesh capabilities.
- A configurable workflow builder or general-purpose low-code platform.
- Advanced demand forecasting or AI-based production planning.
- Full manufacturing execution system (MES) functionality or machine/IoT integrations.
- Advanced warehouse automation, handheld scanning, or conveyor integration.
- Full payroll, statutory filing, or country-specific compliance automation.
- A complete customer-support or marketing automation platform.
- Full fixed-asset depreciation and maintenance planning.
- Offline-first synchronization across devices.
- Complex intercompany consolidation.

These may be evaluated later if there is a concrete product need.

---

## 4. Target Users and Personas

### 4.1 Target organization

The initial target organization is a small or medium-sized manufacturing or trading business with some combination of:

- One or more legal entities or operating branches.
- One or more warehouses.
- Raw materials, semi-finished goods, and finished products.
- Suppliers and business customers.
- Purchase and sales documents.
- Production jobs or work orders.
- A finance function that records payables, receivables, and journals.

For the first implementation, a single organization with one legal entity and multiple warehouses is sufficient to prove the core product. The product model should not prevent adding additional branches or legal entities later.

### 4.2 Personas

| Persona                          | Primary responsibilities                            | Main needs                                                                                  |
| -------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Business Owner / Director        | Oversees overall business performance               | Sales, profitability, cash position, stock value, pending approvals, operational exceptions |
| System Administrator             | Configures the organization and manages users       | Organization settings, users, roles, permissions, document settings                         |
| Sales Executive                  | Manages quotations, customer orders, and deliveries | Customer records, prices, stock availability, order status, delivery status                 |
| Procurement Officer              | Sources and purchases materials                     | Requisitions, suppliers, purchase orders, outstanding receipts, purchase history            |
| Warehouse Officer                | Receives, stores, transfers, and issues goods       | Stock by warehouse, receipts, issues, reservations, stock counts                            |
| Production Planner               | Plans and monitors manufacturing                    | BOMs, material availability, work orders, planned dates, production status                  |
| Production Operator / Supervisor | Records actual production activity                  | Material issue, consumption, scrap, output, work-order progress                             |
| Accountant                       | Manages invoices, payments, journals, and reports   | Accurate source documents, accounts, ledgers, receivables, payables, trial balance          |
| Management Viewer                | Reviews business activity without editing it        | Read-only dashboards and reports within assigned scope                                      |

### 4.3 User experience expectations

- Operational users should be able to find their frequent tasks quickly.
- Document lists should support search, status filters, date filters, and pagination.
- Document details should show a clear status, key information, line items, activity history, and permitted next actions.
- Forms should validate input clearly and preserve user-entered data when recoverable errors occur.
- Users should not be shown actions they cannot perform, but the backend remains responsible for enforcing permissions.

---

## 5. Product Scope and Release Priorities

### 5.1 P0 — Core product release

| Area                    | P0 scope                                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Organization and access | Organization profile, users, memberships, roles, permissions, basic session management                                 |
| Business configuration  | Currency, timezone, fiscal year, document numbering, basic tax settings                                                |
| Catalog                 | Categories, products, units of measure, product types, SKU, product status                                             |
| Business partners       | Customers, suppliers, contact details, addresses, payment terms                                                        |
| Sales                   | Quotations (basic), sales orders, reservations, deliveries, invoices, customer receipts                                |
| Procurement             | Purchase requisitions (basic), purchase orders, goods receipts, supplier bills, supplier payments                      |
| Inventory               | Warehouses, stock balances, stock ledger, reservations, receipts, issues, transfers, adjustments, stock counts (basic) |
| Manufacturing           | BOM, BOM revisions (basic), work orders, material issue/consumption, scrap, finished-goods output                      |
| Finance                 | Chart of accounts, journal entries, posting, reversals, receivables/payables, basic financial reports                  |
| Reporting               | Operational dashboards and essential sales, purchase, stock, production, and finance reports                           |
| Audit and notifications | Basic audit history and in-app notifications for important actions                                                     |

### 5.2 P1 — Business expansion

- Multiple legal entities with more complete entity-level configuration.
- Advanced approval limits and multi-step approvals.
- Customer and supplier performance analysis.
- CRM leads and opportunity tracking.
- Employee directory, departments, leave, and attendance foundations.
- Fixed-asset register and simple asset lifecycle.
- More advanced stock counting and batch/serial traceability.
- Multi-currency transactions and exchange-rate handling.
- More comprehensive production routing and work-center capacity planning.
- Scheduled reports and email notifications.

### 5.3 P2 — Later enhancements

- Payroll and statutory payroll features.
- Advanced supply-chain planning and logistics.
- Advanced demand planning and forecasting.
- Barcode/QR scanning workflows and mobile warehouse tools.
- Advanced quality management.
- Maintenance management and asset depreciation.
- External accounting, banking, e-commerce, and logistics integrations.
- Country-specific tax and regulatory integrations.
- Multi-company consolidation and advanced intercompany transactions.

### 5.4 Scope control

A module is not automatically P0 because it appears in the reference product. P0 is limited to what is required to prove the core manufacturing business cycle and its financial consequences. New feature requests should be assessed against user value, dependencies, and the cost of delaying the core workflows.

---

## 6. Product Structure and Navigation

### 6.1 Main navigation

The application should organize work around business areas, not database tables.

```text
ForgeERP
├── Overview
├── Sales
│   ├── Quotations
│   ├── Sales Orders
│   ├── Deliveries
│   ├── Sales Invoices
│   └── Customer Receipts
├── Procurement
│   ├── Purchase Requisitions
│   ├── Purchase Orders
│   ├── Goods Receipts
│   ├── Supplier Bills
│   └── Supplier Payments
├── Inventory
│   ├── Stock Overview
│   ├── Products
│   ├── Warehouses
│   ├── Stock Movements
│   ├── Transfers
│   ├── Adjustments
│   └── Stock Counts
├── Manufacturing
│   ├── Bills of Materials
│   ├── Work Orders
│   ├── Material Issues
│   └── Production Outputs
├── Finance
│   ├── Chart of Accounts
│   ├── Journal Entries
│   ├── General Ledger
│   ├── Receivables
│   ├── Payables
│   └── Financial Reports
├── Business Partners
│   ├── Customers
│   └── Suppliers
├── Reports
├── Notifications
└── Settings
    ├── Organization
    ├── Users and Roles
    ├── Warehouses
    ├── Units and Categories
    ├── Fiscal Periods
    └── Document Numbering
```
````

Navigation items must be filtered by user permissions. The exact menu grouping may evolve through usability testing, but business terminology should remain consistent.

### 6.2 Common page patterns

Most list pages should provide:

- Page title and short purpose statement.
- Primary action (for example, Create Purchase Order).
- Search and relevant filters.
- Sortable columns where useful.
- Pagination.
- Clear status indicators.
- Empty, loading, and error states.
- Row actions limited to permitted operations.

Most document-detail pages should provide:

- Document number and status.
- Customer, supplier, warehouse, or other business context.
- Document dates and references.
- Line items and totals.
- Activity or audit history.
- Linked documents (for example, order → delivery → invoice → receipt).
- Available next actions based on the document state and user permission.

---

## 7. Core Platform Requirements

## 7.1 Organization and business settings — P0

### Purpose

Represent the business that owns its operational records and establish the context in which users work.

### Functional requirements

- The system MUST support organization creation and profile management.
- An organization MUST have a name, unique business identifier within the product, default timezone, base currency, and status.
- Users MUST be associated with an organization through an explicit membership.
- A user MAY belong to more than one organization, but must explicitly select or enter the active organization context.
- The organization MUST be able to configure branches and warehouses.
- The system SHOULD distinguish an organization from a legal entity and a branch, even if the first demo uses one legal entity.
- Organization-specific configuration MUST not leak between organizations.

### Acceptance criteria

- A user belonging to Organization A cannot view or change Organization B data.
- An organization administrator can update basic settings.
- A user without settings permission cannot modify organization configuration.
- New documents use the active organization's numbering and currency settings.

## 7.2 Users, roles, and permissions — P0

### Purpose

Ensure users can perform only the actions appropriate to their responsibilities.

### Functional requirements

- Administrators MUST be able to invite, activate, deactivate, and assign roles to users.
- The initial role model MUST support role-based permissions.
- Permissions MUST cover viewing, creating, editing drafts, submitting, approving, posting, reversing, and managing settings where relevant.
- Organization scope MUST be enforced on every organization-owned operation.
- The product SHOULD support branch and warehouse scopes for roles that need them.
- Sensitive finance and user-management permissions MUST be separately assignable.

### Suggested initial roles

- Organization Owner
- Administrator
- Sales
- Procurement
- Warehouse
- Production Planner
- Production Operator
- Accountant
- Management Viewer

These are starter roles. Permissions should be configurable rather than hard-coded to role names.

### Acceptance criteria

- A warehouse user can receive goods but cannot post a journal entry unless separately granted that permission.
- A sales user can create an order but cannot approve or post it without the required permission.
- A read-only manager can view permitted reports but cannot mutate source records.
- Unauthorized API requests are rejected even when manually constructed outside the UI.

## 7.3 Business configuration — P0

The system MUST provide manageable configuration for:

- Units of measure and supported conversions.
- Product categories and types.
- Warehouses and storage locations (simple location structure initially).
- Payment terms.
- Basic tax rates/codes.
- Fiscal year and accounting periods.
- Document-number prefixes and sequences.
- Default currency and timezone.

Configuration changes that would invalidate posted transactions MUST be restricted or versioned.

---

## 8. Master Data Requirements

## 8.1 Product catalog — P0

### Purpose

Maintain the products and materials used in buying, selling, storing, and manufacturing.

### Product types

- Raw Material
- Semi-Finished Product
- Finished Product
- Consumable
- Spare Part
- Service

### Product information

A product should support:

- SKU/code.
- Name and description.
- Product type and category.
- Base unit of measure.
- Optional purchase and sales units of measure.
- Optional barcode.
- Default purchase and sales prices.
- Reorder point (optional in first release).
- Inventory tracking enabled/disabled where appropriate.
- Active/inactive status.
- Optional image and attachments.

### Business rules

- SKU MUST be unique within an organization.
- A product referenced by posted transactions MUST NOT be hard-deleted.
- Inactive products cannot be used on new documents unless an explicit exception is granted.
- Unit conversions MUST be explicit; the system must not guess conversions.
- Product type must be compatible with the operation. For example, a service is not a stock-managed raw material.

### Acceptance criteria

- A catalog user can create and update a product.
- Duplicate SKUs in one organization are rejected.
- A product used in inventory transactions remains visible in historical documents after being deactivated.
- Product lists can be filtered by type, category, and status.

## 8.2 Customers and suppliers — P0

### Customer requirements

- Customer code and name.
- Contact persons and contact information.
- Billing and shipping addresses.
- Payment terms.
- Credit limit (optional enforcement in P0; display and warning may be sufficient initially).
- Tax/business reference fields.
- Active/inactive status.
- Sales history and outstanding balance view.

### Supplier requirements

- Supplier code and name.
- Contact persons and contact information.
- Address.
- Payment terms.
- Lead-time notes.
- Bank details only if required, with restricted visibility.
- Purchase history and outstanding balance view.
- Active/inactive status.

### Common rules

- Customer and supplier codes MUST be unique within an organization for their respective record type.
- Referenced partners cannot be hard-deleted.
- Sensitive supplier banking information must be permission-controlled.
- A business may be both a customer and a supplier; the product may link both records to one shared business identity in a later improvement, but separate records are acceptable for P0.

---

## 9. Sales Management — P0

### 9.1 Purpose

Manage customer demand from quotation or direct order through fulfillment, invoicing, and receipt of payment.

### 9.2 Scope

- Customer quotations (basic).
- Sales orders.
- Order confirmation.
- Inventory reservation.
- Partial and complete delivery.
- Sales invoices.
- Customer receipts and payment allocation.
- Credit notes may be deferred unless needed to demonstrate correction workflows; reversals must still be supported in finance.

### 9.3 Main workflow

```text
Quotation (optional)
    ↓
Sales Order — Draft
    ↓ Submit / Approve (if configured)
Sales Order — Confirmed
    ↓
Reserve Available Stock
    ↓
Delivery — Draft
    ↓ Post Delivery
Sales Invoice
    ↓ Post Invoice
Customer Receipt
    ↓ Allocate Receipt
Order / Invoice Closed when fulfilled and settled
```

The workflow must support direct sales-order creation without a quotation.

### 9.4 Sales order requirements

A sales order MUST capture:

- Customer.
- Order date and requested delivery date.
- Delivery address.
- Currency and applicable price basis.
- Product/service lines.
- Quantity and unit price.
- Discount and tax where applicable.
- Notes and terms.
- Order status.

The system SHOULD display stock availability and, where possible, expected availability from open purchase or production activity. It must distinguish actual available stock from expected future supply.

### 9.5 Business rules

- A confirmed order MUST use a valid active customer and valid products.
- Confirmed document lines and prices MUST be preserved as a snapshot; later master-data price changes must not rewrite historical orders.
- Reservation quantity MUST NOT exceed the configured available quantity unless an authorized backorder policy allows it.
- Partial delivery MUST be supported.
- Total delivered quantity MUST NOT exceed the fulfillable quantity without an explicit authorized adjustment.
- Cancelling an order MUST release its remaining reservations.
- An invoice must reference the appropriate order and/or delivery according to the configured billing policy.
- A posted invoice cannot be silently edited or deleted.
- Customer receipts must be allocated to one or more eligible outstanding invoices; unallocated amounts must remain identifiable.

### 9.6 Sales order states

Suggested states:

`DRAFT → SUBMITTED → APPROVED → CONFIRMED → PARTIALLY_FULFILLED → FULFILLED → CLOSED`

Exceptional states: `REJECTED`, `CANCELLED`.

Approval may be skipped when the organization has no approval requirement. State transitions must be explicit and validated.

### 9.7 Acceptance criteria

- A sales user can create a quotation and convert it to an order.
- A sales user can also create an order directly.
- Confirming an order reserves eligible stock or clearly reports insufficient availability.
- Warehouse users can create and post partial deliveries.
- The delivered quantity and remaining quantity are visible.
- An invoice can be created from eligible order/delivery quantities.
- A receipt can be recorded and allocated to an invoice.
- The order, delivery, invoice, receipt, and accounting references can be navigated from the related document views.

---

## 10. Procurement Management — P0

### 10.1 Purpose

Manage the purchase of materials and services from supplier request through receipt, supplier billing, and payment.

### 10.2 Scope

- Basic purchase requisition.
- Purchase order.
- Supplier and purchase price selection.
- Partial goods receipt.
- Supplier bill.
- Supplier payment.
- Basic purchase order / receipt / bill matching.

Request-for-quotation comparison, supplier portal, and advanced vendor scorecards are deferred.

### 10.3 Main workflow

```text
Purchase Requisition (optional)
    ↓
Purchase Order — Draft
    ↓ Submit / Approve
Purchase Order — Approved / Sent
    ↓
Goods Receipt — Draft
    ↓ Post Receipt
Inventory Increases
    ↓
Supplier Bill
    ↓ Post Bill
Accounts Payable Increases
    ↓
Supplier Payment
    ↓
Accounts Payable Decreases
```

A purchase order may be created directly without a requisition.

### 10.4 Purchase order requirements

A purchase order MUST capture:

- Supplier.
- Order date and expected receipt date.
- Deliver-to warehouse.
- Product/service lines.
- Quantity, unit, unit price, discount, and tax where applicable.
- Currency and payment terms.
- Internal notes and supplier-facing notes.
- Status and document references.

### 10.5 Goods receipt requirements

- A receipt MUST reference a purchase order, except for explicitly permitted non-PO receipts.
- Partial receipts MUST be supported.
- Received, accepted, and rejected quantities SHOULD be distinguishable where inspection is used.
- Posting a goods receipt MUST create the corresponding inventory movement.
- Receipt records MUST retain the product, quantity, warehouse, date, and source-document references.

### 10.6 Matching and business rules

- Supplier invoices SHOULD be checked against purchase order and goods receipt quantities and prices.
- Variances must be visible; the system must not silently accept a mismatch.
- A purchase order may have multiple receipts.
- A receipt cannot exceed the remaining order quantity unless an authorized tolerance is configured.
- A posted receipt cannot be edited directly; corrections use a return or adjustment workflow.
- A posted supplier bill cannot be silently edited or deleted.
- Supplier payments must be allocated to bills or retained as identifiable unallocated payments.

### 10.7 Purchase order states

`DRAFT → SUBMITTED → APPROVED → SENT → PARTIALLY_RECEIVED → RECEIVED → CLOSED`

Exceptional states: `REJECTED`, `CANCELLED`.

The application may use a simpler state set when approval is not configured, but state transitions must remain explicit.

### 10.8 Acceptance criteria

- A procurement user can create and approve a purchase order.
- A warehouse user can receive the order in multiple deliveries.
- Posting a receipt increases stock at the selected warehouse.
- The purchase order shows ordered, received, rejected, and remaining quantities.
- A supplier bill can be matched to the order and receipts, with discrepancies highlighted.
- A supplier payment can be recorded and allocated.
- Procurement documents link to the resulting inventory and finance records.

---

## 11. Inventory and Warehouse Management — P0

### 11.1 Purpose

Provide reliable visibility and traceability of stock across warehouses and business operations.

Inventory is a core product capability. A stock balance is not an editable standalone number; every change must be supported by a traceable stock movement.

### 11.2 Scope

- Warehouses.
- Simple storage locations.
- Stock overview by product and warehouse.
- Stock ledger/movement history.
- Goods receipts and issues.
- Sales reservations and release of reservations.
- Warehouse transfers.
- Stock adjustments.
- Basic stock counts.
- Reorder alerts.
- Initial stock valuation.

Batch and serial tracking can be deferred unless it is needed for the chosen demo scenario.

### 11.3 Stock quantities

The product must distinguish:

- **On hand:** physical stock recorded at the warehouse.
- **Reserved:** stock committed to eligible demand but not yet issued.
- **Available:** on-hand less reserved.
- **Incoming:** expected supply from open purchase or transfer documents; informational only until received.

Basic calculation:

`Available quantity = On-hand quantity - Reserved quantity`

Incoming quantity must not be included in on-hand or available quantity until the relevant receipt is posted.

### 11.4 Stock movement types

- Opening balance.
- Purchase receipt.
- Sales delivery/issue.
- Production material issue.
- Production finished-goods receipt.
- Warehouse transfer out.
- Warehouse transfer in.
- Stock adjustment increase/decrease.
- Supplier return.
- Customer return (when returns are implemented).

### 11.5 Business rules

- Every posted stock change MUST create a movement record.
- Posted stock movements MUST be immutable; corrections require a compensating movement.
- A transfer MUST record both the source decrease and destination increase and retain a common transfer reference.
- A reservation changes reserved/available quantity, not physical on-hand quantity.
- Releasing or cancelling a reservation restores availability.
- Stock issue MUST validate available quantity and the organization's negative-stock policy.
- The initial default SHOULD prevent negative stock.
- Stock balances must be updated safely when concurrent operations affect the same product and warehouse.
- A movement must preserve its source document reference where one exists.
- A product with historical stock movements cannot be hard-deleted.

### 11.6 Stock valuation

For P0, implement **weighted average cost** as the initial costing method, with clear documentation of its calculation and posting behavior. FIFO may be considered later. Do not allow a user to casually switch costing methods after valuation transactions have been posted.

The initial product release should prioritize reliable quantity tracking and explainable valuation over advanced landed-cost allocation.

### 11.7 Acceptance criteria

- Users can inspect on-hand, reserved, available, and incoming quantities separately.
- A posted receipt changes on-hand stock and creates a ledger movement.
- A reservation reduces availability but does not reduce on-hand stock.
- A posted issue reduces stock and records its source.
- A transfer produces traceable source and destination records.
- Users can filter movement history by product, warehouse, date, and movement type.
- A stock balance can be reconciled to the movement history.
- Concurrent reservation/issue attempts cannot silently oversell stock.

---

## 12. Manufacturing and Production — P0

### 12.1 Purpose

Plan and record the conversion of raw materials into semi-finished or finished products.

### 12.2 Scope

- Bills of Materials (BOM).
- Basic BOM revision history.
- Work orders.
- Material requirement calculation.
- Material availability check.
- Material reservation and issue.
- Actual material consumption.
- Scrap/wastage recording.
- Finished-goods output.
- Basic production costing.

Advanced routing, finite-capacity scheduling, machine integration, and detailed quality management are deferred.

### 12.3 Bill of Materials

A BOM defines the components and quantities required to produce a target product.

Example: **Wooden Office Desk**

| Component          | Planned quantity | Unit  |
| ------------------ | ---------------: | ----- |
| Wooden board       |                2 | Sheet |
| Steel frame        |                1 | Set   |
| Screws             |               20 | Piece |
| Finishing material |              0.5 | Litre |

A BOM MUST include:

- Parent/finished product.
- Version or revision identifier.
- Component products.
- Component quantities and units.
- Effective or active status.
- Notes and expected scrap where applicable.

A released work order must retain the BOM version used at release. Later BOM edits must not change an existing work order's material requirements.

### 12.4 Work order requirements

A work order MUST capture:

- Work order number.
- Product to manufacture.
- Planned quantity.
- BOM revision.
- Planned start/due dates.
- Source warehouse and output warehouse, as applicable.
- Material requirements.
- Actual material issues/consumption.
- Scrap quantity/reason.
- Finished output quantity.
- Responsible user or team.
- Status and activity history.

### 12.5 Main workflow

```text
Create Work Order
    ↓
Select Product, Quantity, and BOM Revision
    ↓
Calculate Material Requirements
    ↓
Check Material Availability
    ↓
Reserve / Issue Materials
    ↓
Record Actual Consumption and Scrap
    ↓
Record Finished Output
    ↓
Receive Finished Goods into Warehouse
    ↓
Review Cost and Close Work Order
```

### 12.6 Business rules

- A released work order MUST reference a valid BOM revision.
- Material requirements MUST be calculated from the work-order quantity and BOM quantities, with documented unit conversion and scrap rules.
- A material shortage must be clearly shown before release or issue.
- Actual consumption MUST be recorded separately from planned consumption.
- Scrap/wastage MUST be traceable by quantity and reason when recorded.
- Material issue MUST create inventory movements.
- Finished-goods receipt MUST create inventory movements.
- Output quantity cannot exceed a configured allowed quantity without an explicit authorized exception.
- A completed work order cannot be edited as if it were still in progress; corrections require an adjustment or documented reopening policy.
- Production cost must be explainable from material cost and any supported additional cost components.

### 12.7 Work order states

`DRAFT → RELEASED → IN_PROGRESS → PARTIALLY_COMPLETED → COMPLETED → CLOSED`

Exceptional states: `ON_HOLD`, `CANCELLED`.

A work order can move directly from `IN_PROGRESS` to `COMPLETED` when the planned output is recorded in one operation. Invalid transitions must be rejected.

### 12.8 Acceptance criteria

- A user can define a BOM for a finished product.
- A user can create a work order for a planned quantity.
- The system calculates required component quantities.
- The system displays material shortages before release.
- Material issue decreases raw-material stock and creates ledger records.
- Actual consumption and scrap can be recorded.
- Finished output increases finished-goods stock.
- Work-order details show planned versus actual consumption and output.
- The work order retains the BOM revision used when it was released.

---

## 13. Accounting and Finance — P0

### 13.1 Purpose

Provide a consistent financial record of business transactions and basic management reporting.

Accounting is not a free-form collection of editable totals. Posted accounting records must preserve double-entry integrity and source-document traceability.

### 13.2 Scope

- Chart of Accounts.
- Accounting periods.
- Manual journal entries.
- Journal posting and reversal.
- Customer invoices and receipts.
- Supplier bills and payments.
- Accounts receivable and payable views.
- General Ledger.
- Trial Balance.
- Profit and Loss.
- Balance Sheet.
- Basic cash/bank accounts.

A complete local statutory tax filing engine, bank-feed reconciliation, consolidation, and advanced treasury are out of scope for P0.

### 13.3 Chart of Accounts

Support the standard account groups:

- Assets.
- Liabilities.
- Equity.
- Revenue.
- Expenses.

Each account should include code, name, account type, status, and any required parent/group relationship. Account codes must be unique within the relevant accounting scope.

### 13.4 Journal entry requirements

A journal entry MUST include:

- Journal number.
- Legal entity/organization context.
- Posting date.
- Description/reference.
- One or more debit and credit lines.
- Account references.
- Amount and currency as supported.
- Source-document reference, when generated by an operational transaction.
- Status and actor information.

### 13.5 Accounting rules

- Every posted journal entry MUST balance: total debits equal total credits.
- Draft entries may be edited by authorized users; posted entries may not be edited or deleted.
- Corrections to posted entries MUST use reversal or adjustment entries.
- Posting MUST validate that the accounting period is open.
- Duplicate posting of the same source document MUST be prevented.
- Source documents and generated journal entries must link to one another.
- Monetary calculations MUST use decimal-safe values and rounding rules.
- Reports MUST be derived from posted records, not manually maintained totals.

### 13.6 Illustrative posting behavior

These examples describe expected accounting direction; the exact account mapping is organization-configurable and must be validated as part of implementation.

| Business event                         | Debit                                               | Credit                                     |
| -------------------------------------- | --------------------------------------------------- | ------------------------------------------ |
| Sales invoice                          | Accounts Receivable                                 | Sales Revenue and applicable tax liability |
| Customer payment                       | Cash/Bank                                           | Accounts Receivable                        |
| Supplier bill                          | Inventory or Expense and applicable recoverable tax | Accounts Payable                           |
| Supplier payment                       | Accounts Payable                                    | Cash/Bank                                  |
| Eligible inventory issue to production | Work in Progress or relevant production account     | Inventory                                  |
| Finished-goods completion              | Finished Goods Inventory                            | Work in Progress                           |

### 13.7 Finance reports

P0 reports:

- Trial Balance.
- General Ledger.
- Profit and Loss.
- Balance Sheet.
- Accounts Receivable Aging (basic).
- Accounts Payable Aging (basic).
- Inventory Valuation (based on supported costing method).

Cash Flow reporting may be included when the underlying classification is reliable; otherwise it should be clearly marked as a later enhancement rather than presenting misleading figures.

### 13.8 Acceptance criteria

- An accountant can create and post a balanced journal entry.
- An unbalanced journal cannot be posted.
- A posted journal cannot be edited or deleted.
- A reversal creates a traceable correcting entry.
- A closed period rejects ordinary posting.
- Posting a sales invoice and supplier bill creates the configured financial entries.
- Customer and supplier payments update the appropriate outstanding balances.
- Trial Balance debits and credits reconcile for the selected reporting scope.
- Financial reports are reproducible from posted journal entries.

---

## 14. Reporting and Dashboard — P0

### 14.1 Purpose

Give each user role a practical overview of the work and exceptions relevant to that role.

### 14.2 Executive overview

Potential dashboard indicators:

- Sales for the selected period.
- Purchase value for the selected period.
- Gross margin where cost data is reliable.
- Cash/bank balances where maintained.
- Outstanding receivables.
- Outstanding payables.
- Inventory valuation.
- Open sales orders.
- Open purchase orders.
- Active work orders.
- Low-stock alerts.
- Pending approvals.

Every KPI must have a clear definition, period, scope, and drill-down path. Do not display a metric until its source data and calculation are reliable.

### 14.3 Operational dashboards

- **Sales:** orders awaiting confirmation, orders awaiting delivery, overdue deliveries, unpaid invoices.
- **Procurement:** requisitions awaiting approval, orders awaiting receipt, overdue supplier deliveries, bills awaiting payment.
- **Warehouse:** low-stock items, pending receipts, pending issues, transfers in progress, stock-count variances.
- **Production:** released work orders, material shortages, overdue work orders, planned versus actual output.
- **Finance:** invoices due, overdue receivables/payables, unposted journals, period status.

### 14.4 Reporting requirements

- Date-range filtering where relevant.
- Organization, branch, warehouse, product, customer, and supplier filters where relevant.
- Clear currency and unit labels.
- Export to CSV for suitable tabular reports.
- Print-friendly views for important documents.
- PDF export may be added after the underlying report is stable.
- Large reports should not freeze the user's browser.

### 14.5 Acceptance criteria

- Users see only data within their authorized organization and scope.
- Dashboard totals link to the records that contribute to them.
- The report displays its date range and filters.
- Empty data is presented as zero or an explicit empty state, not as a calculation error.
- Financial figures reconcile with the relevant posted finance records.

---

## 15. Audit, Activity History, and Notifications — P0

### 15.1 Audit and activity history

The system SHOULD record important user and business actions, including:

- User and role changes.
- Organization setting changes.
- Document creation and material edits.
- Submission and approval actions.
- Posting and reversal actions.
- Inventory adjustments.
- Work-order release and completion.

An audit record should identify the actor, action, affected record, timestamp, and relevant reason or summary. It must not store passwords, authentication tokens, or unnecessary sensitive data.

### 15.2 Notifications

P0 notifications can be in-app only.

Examples:

- A document requires the user's approval.
- A purchase receipt is overdue.
- Stock is below its reorder point.
- A work order has a material shortage.
- An invoice is approaching or past its due date.
- A transaction was approved, rejected, or reversed.

Notifications should link to the relevant record and should not replace the source document's status or activity history.

### 15.3 Acceptance criteria

- Important posting and approval actions are visible in document history.
- Users can see unread notifications and mark them as read.
- A notification opens the related authorized record.
- Users cannot use a notification link to bypass normal access checks.

---

## 16. Future Product Modules

These modules are explicitly acknowledged but are not required to complete the core manufacturing ERP release.

### 16.1 CRM — P1

Potential features:

- Leads and prospects.
- Lead source and ownership.
- Customer interaction notes.
- Follow-up tasks.
- Opportunities and stages.
- Conversion to customer or quotation.

Keep CRM lightweight unless the product's target customers demonstrate a real need for a broader sales pipeline.

### 16.2 HRM — P1/P2

Potential staged scope:

- Employee directory and profiles.
- Departments and designations.
- Attendance records.
- Leave requests and approvals.
- Payroll configuration and processing (P2).

Payroll and statutory compliance must be separately specified and verified for the applicable jurisdiction before implementation.

### 16.3 Asset Management — P1/P2

Potential features:

- Asset register.
- Asset category and identifier.
- Purchase and assignment information.
- Location and responsible employee.
- Status and maintenance history.
- Depreciation and disposal (later, with finance requirements).

### 16.4 Advanced supply chain — P2

Potential features:

- Supplier performance scorecards.
- Logistics/shipment tracking.
- Advanced replenishment suggestions.
- Demand planning.
- Multi-stage sourcing and procurement comparison.

---

## 17. Cross-Module Business Workflows

These workflows are the product's most important end-to-end acceptance scenarios.

### 17.1 Procure raw materials

1. A procurement user creates a requisition or directly creates a purchase order.
2. The appropriate user reviews and approves the order when approval is required.
3. The purchase order is sent or marked as placed with the supplier.
4. A warehouse user creates a goods receipt against the order.
5. The warehouse user records accepted and rejected quantities where applicable.
6. Posting the receipt creates inventory movements and updates stock.
7. The procurement/accounting user records the supplier bill.
8. The bill is checked against the purchase order and receipt.
9. Finance posts the bill and the supplier payable is recognized.
10. A supplier payment is recorded and allocated.

**Expected result:** The purchase order, receipt, stock movement, supplier bill, payment, and accounting entries are linked and traceable.

### 17.2 Manufacture finished goods

1. A catalog user creates a finished product.
2. A production user defines and activates its BOM.
3. A planner creates a work order and chooses its BOM revision.
4. The system calculates component requirements.
5. The planner reviews material availability and shortages.
6. Materials are reserved or issued according to the workflow.
7. A production user records actual material consumption and scrap.
8. The production user records completed output.
9. Finished goods are received into the selected warehouse.
10. The work order is reviewed and closed.

**Expected result:** Raw-material reductions, production consumption, finished-goods increases, and resulting cost records are traceable to the work order.

### 17.3 Sell finished goods

1. A sales user creates a quotation or sales order.
2. The customer, products, prices, requested dates, and delivery address are confirmed.
3. The order is approved where required.
4. Inventory is reserved or a shortage/backorder is recorded.
5. The warehouse prepares and posts a full or partial delivery.
6. An invoice is generated from eligible quantities.
7. Finance posts the invoice.
8. A customer receipt is recorded and allocated.
9. The order and invoice statuses reflect fulfillment and settlement.

**Expected result:** The sales order, stock reservation, delivery, invoice, receipt, and accounting records agree.

### 17.4 Correct a posted transaction

1. An authorized user identifies the original transaction.
2. The user requests the permitted correction or reversal.
3. The system validates whether the transaction can be reversed and whether dependent documents exist.
4. A compensating inventory or financial record is created.
5. The original posted record remains unchanged.
6. The reversal references the original and records the actor and reason.

**Expected result:** The current business position is corrected without destroying the historical audit trail.

---

## 18. Shared Business Rules and Data Integrity

The following rules apply throughout the product:

1. All business records MUST belong to an organization.
2. A request's organization context MUST be validated against the authenticated user's membership and permissions.
3. Records referenced by posted transactions MUST not be hard-deleted.
4. Draft documents may be edited according to permissions; posted documents are immutable.
5. Important document state changes must use explicit actions rather than arbitrary status editing.
6. Posted inventory changes must have stock movement records.
7. Posted financial transactions must have balanced journal entries where accounting is applicable.
8. Business documents must retain the names, prices, quantities, and other relevant values that applied at the time of confirmation or posting.
9. Document numbering must be unique within its defined organization/document scope.
10. Quantity and money calculations must use decimal-safe values and explicit units/rounding rules.
11. Date/time display must respect organization settings; stored timestamps must preserve an unambiguous point in time.
12. Critical operations must prevent duplicate submission or duplicate posting.
13. Error messages must explain what the user can correct without exposing sensitive implementation details.
14. A business transaction must be traceable to the user and source document that initiated it.

---

## 19. Document Numbering and Business Documents

The product should support configurable document prefixes and sequential numbers.

Examples:

- `SO-2026-000001` — Sales Order
- `PO-2026-000001` — Purchase Order
- `GRN-2026-000001` — Goods Receipt Note
- `DN-2026-000001` — Delivery Note
- `INV-2026-000001` — Sales Invoice
- `BILL-2026-000001` — Supplier Bill
- `WO-2026-000001` — Work Order
- `JE-2026-000001` — Journal Entry

Requirements:

- Numbering sequences must be concurrency-safe.
- Duplicate numbers must be prevented.
- Numbering scope and reset behavior must be configurable and documented.
- Posted document numbers must not be reused.
- Draft-number behavior (whether assigned on creation or posting) must be consistent for each document type.

---

## 20. Localization and Market Assumptions

### 20.1 Initial defaults

The initial demo configuration should support:

- Country: Bangladesh.
- Currency: BDT.
- Timezone: Asia/Dhaka.
- Locale: English (Bangladesh) where available.
- Optional Bangla labels/content as a later UX enhancement.

These are defaults, not hard-coded product limitations.

### 20.2 Localization requirements

- Currency, date, time, and number formatting should respect organization settings.
- Product quantities must display their unit of measure.
- Address fields should be flexible enough for local and international addresses.
- Tax names and rates should be configurable.
- Financial documents must clearly display their currency.

### 20.3 Compliance boundary

A configurable tax field or tax calculation does not establish legal or statutory compliance. Bangladesh VAT, tax, payroll, and regulatory reporting requirements must be separately researched and reviewed before the product claims compliance or generates statutory returns. Draft summaries may carry an internal reviewer decision and source-journal evidence; these remain working papers and do not authorize or submit a filing.

---

## 21. UX and Visual Product Requirements

### 21.1 Design direction

ForgeERP should feel like a cohesive professional business application: information-dense where users need it, calm and readable, and consistent across modules.

The UI will use a customized shadcn/ui-based design system. shadcn/ui is the component foundation, not the finished product identity.

### 21.2 Design-system requirements

The shared design system must define:

- Color tokens for light and dark themes.
- Typography scale and font weights.
- Spacing scale.
- Border and radius conventions.
- Shadows and elevation.
- Form control sizes.
- Table density and row behavior.
- Focus, hover, active, disabled, loading, success, warning, and error states.
- Status badges and semantic colors.
- Accessible contrast and keyboard behavior.

All business modules must use the shared tokens and components. Individual modules should not invent independent button, form, table, or dialog styles.

### 21.3 Common interaction requirements

- Destructive or irreversible actions require clear confirmation.
- Posting actions must explain the consequence and cannot be represented as ordinary Save actions.
- Long forms should be grouped into understandable sections.
- Validation should appear near the relevant field and in a useful form-level summary when appropriate.
- Tables should preserve useful filters and sorting during navigation where practical.
- Empty states should explain the next useful action.
- Status and next permitted actions must be visible on document detail pages.
- Loading and failure states must not imply that a transaction succeeded.

### 21.4 Accessibility and responsiveness

- Core workflows should be usable with keyboard navigation.
- Interactive elements must have accessible labels.
- Status must not rely on color alone.
- Layouts must remain usable on common laptop and tablet widths.
- Mobile support in the first release is responsive access, not a separate native mobile application.

---

## 22. Non-Functional Product Requirements

These requirements define expected product quality without prescribing distributed infrastructure.

### 22.1 Reliability and data integrity

- Critical business operations must be atomic where they share a database transaction.
- Failed operations must not leave partial stock or accounting changes.
- Posted documents must remain historically traceable.
- Important business calculations must have automated tests.
- Backups and restoration procedures must be documented and tested before the portfolio release.

### 22.2 Performance

Initial targets for a documented local or hosted test environment:

| Interaction                  |        Initial target |
| ---------------------------- | --------------------: |
| Common list/read request     |      p95 under 300 ms |
| Common create/update request |      p95 under 500 ms |
| Main dashboard initial data  | p95 under 1.5 seconds |
| Default table page size      |               25 rows |
| Maximum standard page size   |              100 rows |

These are targets, not guarantees. Measure realistic data volumes before optimization. Large exports and expensive reports may be generated outside the immediate request cycle if needed.

### 22.3 Security and privacy

- The backend must validate authentication and permissions for every protected operation.
- Organization isolation must be tested.
- Passwords and secrets must never be logged.
- Sensitive data such as bank details must be restricted to authorized roles.
- File uploads, if enabled, must validate type and size.
- Errors must not reveal credentials, secrets, or database internals.
- Audit records must avoid storing unnecessary sensitive values.

### 22.4 Usability

- Main business workflows should have predictable navigation and terminology.
- Users should be able to search and filter long lists.
- Forms should minimize repeated entry by using existing partner, product, warehouse, and document data.
- Important records should have a useful activity trail and related-document links.

### 22.5 Maintainability

- Features should be grouped by business capability.
- Business rules should have one clear place of ownership.
- Shared UI behavior should come from the design system.
- Product terminology should be consistent across UI, API, and documentation.
- Avoid introducing infrastructure or abstractions without a concrete product need.

---

## 23. End-to-End Acceptance Test Catalogue

The following scenarios define the minimum full-product demonstration.

| ID     | Scenario               | Expected outcome                                                                                    |
| ------ | ---------------------- | --------------------------------------------------------------------------------------------------- |
| E2E-01 | Organization setup     | Create organization, configure basic settings, invite users, assign roles.                          |
| E2E-02 | Permission enforcement | Restricted user cannot access another organization's records or execute forbidden actions.          |
| E2E-03 | Product setup          | Create raw materials and finished goods with valid units and SKUs.                                  |
| E2E-04 | Procurement receipt    | Create PO, post partial/full receipt, verify inventory movement and stock.                          |
| E2E-05 | Inventory transfer     | Transfer stock between warehouses and verify both sides of the movement.                            |
| E2E-06 | Production execution   | Create BOM/work order, issue materials, record output, verify stock changes.                        |
| E2E-07 | Sales fulfillment      | Create order, reserve stock, deliver goods, invoice customer.                                       |
| E2E-08 | Customer payment       | Record receipt, allocate it to invoice, verify receivable reduction.                                |
| E2E-09 | Supplier payment       | Record supplier bill and payment, verify payable reduction.                                         |
| E2E-10 | Accounting integrity   | Post journals, reject unbalanced journal, reverse a posted entry, verify trial balance.             |
| E2E-11 | Auditability           | Verify important approvals, postings, and reversals have actor and timestamp history.               |
| E2E-12 | Reporting              | Verify stock, order, production, receivable, payable, and financial reports against source records. |

A scenario passes only when the UI workflow, API behavior, persisted records, and relevant business calculations agree.

---

## 24. Release Plan and Exit Criteria

### Release 0 — Product foundation

**Scope:** organization setup, users, roles, settings, product catalog, customers, suppliers.

**Exit criteria:** a demo organization can be configured and its users can maintain master data with correct access controls.

### Release 1 — Inventory and procurement

**Scope:** warehouses, stock ledger, reservations, receipts, issues, transfers, purchase orders, supplier bills.

**Exit criteria:** users can procure materials, receive them, inspect stock, and trace changes to source documents.

### Release 2 — Manufacturing

**Scope:** BOM, BOM revisions, work orders, material issues, consumption, scrap, output, basic costing.

**Exit criteria:** users can produce finished goods from raw materials with traceable quantities and costs.

### Release 3 — Sales and finance

**Scope:** quotations, orders, delivery, invoicing, payments, chart of accounts, journals, ledger, trial balance, essential statements.

**Exit criteria:** a completed sales cycle and a purchase cycle produce consistent operational and financial records.

### Release 4 — Reporting and portfolio readiness

**Scope:** dashboards, reports, audit history, in-app notifications, demo data, user guide, deployment and restoration verification.

**Exit criteria:** an external reviewer can access the demo, complete the core workflows, and understand how the product works from its documentation.

### Release policy

A release should be judged by completed business workflows, not by the number of screens or modules marked complete. It is acceptable to defer a low-value feature rather than ship a workflow that produces unreliable stock or financial records.

Each release is delivered through SDD-first sprints. The major implementation plan is `docs/sdd/sprint-plan.md`. Each sprint requires documented feature specs, explicit user confirmation and implementation consent before code is written, and verification before consent is requested for the next sprint.

---

## 25. Demo Organization and Seed Scenario

The portfolio demo should use fictional data and should make the core workflows easy to understand.

### Suggested demo business

**Name:** Northstar Furniture Works  
**Industry:** Furniture manufacturing  
**Country:** Bangladesh  
**Base currency:** BDT  
**Timezone:** Asia/Dhaka

### Suggested master data

- 2 warehouses: Raw Materials and Finished Goods.
- 8–12 raw materials (boards, timber, steel frame, screws, adhesive, finishing material, packaging).
- 3–5 finished products (office desk, dining table, cabinet, chair, shelf).
- 3 suppliers.
- 3 customers.
- 2–3 BOMs.
- 2 active work orders.
- Sample purchase orders, goods receipts, sales orders, deliveries, invoices, and payments.
- A small chart of accounts and posted journal examples.

### Demo roles

- Administrator.
- Sales user.
- Procurement user.
- Warehouse user.
- Production user.
- Accountant.
- Read-only manager.

Seed data should tell a coherent story: purchased materials are received, consumed in production, converted to finished goods, sold, delivered, invoiced, and paid.

---

## 26. Risks, Assumptions, and Open Product Decisions

### 26.1 Key risks

| Risk                              | Why it matters                                                   | Product response                                                                   |
| --------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Scope expansion                   | Too many modules can prevent completion of the core workflows.   | Protect P0 scope and defer P1/P2 features.                                         |
| Incorrect inventory logic         | Stock errors affect procurement, production, sales, and costing. | Use traceable movements, explicit reservations, and inventory acceptance tests.    |
| Incorrect accounting behavior     | Financial reports become untrustworthy.                          | Use double-entry rules, immutable posting, reversal, and reconciliation tests.     |
| Unclear manufacturing assumptions | BOM and consumption rules vary by business.                      | Use one simple furniture-manufacturing demo scenario and document its assumptions. |
| Localization/compliance gaps      | Tax and payroll rules change and vary by jurisdiction.           | Keep tax configurable and avoid unsupported compliance claims.                     |
| Poor usability                    | Operational users may avoid a technically correct system.        | Standardize the UI and validate complete workflows, not isolated components.       |

### 26.2 Working assumptions for P0

- One organization with one primary legal entity is sufficient for the first complete demo.
- Multiple warehouses are supported from the beginning.
- BDT is the initial demo base currency.
- The initial costing method is weighted average cost.
- Negative stock is disabled by default.
- A purchase order and sales order can be created without a preceding requisition or quotation.
- Partial purchase receipts and sales deliveries are supported.
- Approval workflows can be simple: submit/approve where required, otherwise skip approval.
- In-app notifications are sufficient for P0.
- Tax configuration is basic and is not a statement of statutory compliance.

### 26.3 Decisions to confirm before the relevant module is implemented

1. Whether P0 requires multiple legal entities or only one organization with multiple branches and warehouses.
2. Whether sales invoices may be issued before delivery for selected customers or products.
3. Whether purchase receipts require a separate quality-inspection step.
4. Whether a production work order permits partial output and multiple output receipts.
5. Whether production costing includes labor/overhead in P0 or only material cost.
6. Whether customer returns and supplier returns are required for the first demo.
7. Whether P0 supports only BDT transactions or also foreign-currency transactions.
8. Which local tax fields and document requirements are necessary for the intended demo, after verification.

These decisions should be resolved when their module specification is prepared, rather than introducing generalized frameworks prematurely.

---

## 27. Product Definition of Ready and Done

### Definition of Ready

A feature is ready to be implemented when:

- Its user/business problem is clear.
- The actors and permissions are identified.
- The happy path and important exception paths are documented.
- Its state transitions are understood.
- Its data inputs and outputs are known.
- Cross-module effects are identified.
- Acceptance criteria can be tested.
- Open business decisions that block implementation are resolved.

### Definition of Done

A feature is done when:

- The documented workflow works end to end.
- Business rules are enforced by the backend.
- Unauthorized actions are rejected.
- Relevant data is persisted correctly.
- Critical multi-record operations use appropriate database transactions.
- Loading, empty, validation, success, and error UI states are handled.
- Related records and activity history are visible where applicable.
- Automated tests cover critical rules and failure cases.
- Product documentation is updated.

---

## 28. Document Ownership and Change Control

This document is the product-level source of truth for ForgeERP's scope and expected business behavior.

Related documents are maintained separately. The following two exist in the current working tree:

- `docs/product-blueprint.md` — navigation, user journeys, screen concepts, and experience rules.
- `docs/technical-arch-v1.1.md` — approved technology choices and application structure.

The following are planned and do **not** exist yet. Create them when the corresponding work is specified; do not treat them as current sources of truth:

- `docs/database-specs.md` — data entities, relationships, constraints, and migration conventions.
- `docs/api-specs.md` — REST resource contracts, validation, pagination, and errors.
- `docs/ui-ux-specs.md` — navigation, page-level behavior, and shared design system.
- `docs/development-bible.md` — repository standards, coding conventions, testing, and local development.
- `docs/modules/<module-name>.md` — detailed requirements for each business module.

When implementation reveals that a product assumption is wrong, update the product specification and record the reason. Do not silently change a business rule in code alone.

---

## 29. Final Product Acceptance Statement

ForgeERP's first complete release is successful when a reviewer can use a realistic demo organization to:

1. Set up users, roles, products, customers, suppliers, and warehouses.
2. Purchase and receive raw materials.
3. Inspect and transfer inventory.
4. Define a BOM and execute a manufacturing work order.
5. Receive finished goods into inventory.
6. Create a customer order and deliver finished goods.
7. Invoice the customer and record payment.
8. Record supplier bills and payments.
9. Inspect the resulting stock movements and accounting entries.
10. Review operational reports and basic financial statements.
11. Trace important actions to the user and source document.

The product should demonstrate that business workflows, data integrity, and user experience work together. **Completing this coherent business cycle is more important than implementing a large number of loosely connected ERP modules.**

---

## Reference

- [BASE ERP — Bravosoft](https://bravosoftltd.com/base-erp/) — used as a scope and market reference for manufacturing, inventory, finance, sales, procurement, HRM, supply chain, CRM, and asset-management capabilities. Accessed 29 November 2026.

```

```
