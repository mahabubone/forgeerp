# ForgeERP — Product Blueprint

> **Document:** Product Experience, Information Architecture & Business Workflow Blueprint  
> **Product:** ForgeERP _(working name)_  
> **Version:** 1.0  
> **Status:** Proposed baseline  
> **Last updated:** 29 November 2026  
> **Companion document:** [`product-specs.md`](./product-specs.md)  
> **Product type:** Manufacturing-first ERP for small and medium-sized businesses

---

## 1. Purpose of This Document

This document describes **how ForgeERP is organized as a product**: its navigation, user experience, major business records, relationships between modules, user journeys, and the way information should appear across the application.

It complements `product-specs.md`:

| Document                         | Primary question                                 | Contains                                                                                   |
| -------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `product-specs.md`               | What must the product do?                        | Goals, scope, requirements, business rules, acceptance criteria                            |
| `product-blueprint.md`           | How does the product fit together for users?     | Product structure, navigation, screens, journeys, document relationships, experience rules |
| Future module specifications     | How should a particular module behave in detail? | Detailed field definitions, validations, states, permissions, edge cases                   |
| Technical architecture documents | How will the application be implemented?         | NestJS modules, REST APIs, Drizzle schema, workspace and development conventions           |

This is a **product blueprint**, not a technical architecture specification. It deliberately avoids prescribing distributed services, event infrastructure, microservices, or implementation abstractions.

### 1.1 Product design principles

1. Organize navigation around business work, not database tables.
2. Make important business documents the center of each workflow.
3. Show users what happened, what is happening, and what they can do next.
4. Keep a clear link between source documents and their downstream records.
5. Separate draft work from approved or posted business transactions.
6. Make operational status and exceptions visible without forcing users to inspect raw records.
7. Prefer a small number of consistent page patterns over a different UI for every module.
8. Use the same vocabulary in navigation, page titles, buttons, statuses, and documentation.
9. Present complexity progressively: common tasks first, advanced details when required.
10. Maintain one coherent visual language across every product surface.

---

## 2. Product at a Glance

### 2.1 The product in one sentence

ForgeERP connects a manufacturer's purchasing, inventory, production, sales, and finance activities through a shared set of business records and traceable workflows.

### 2.2 The central business cycle

```mermaid
flowchart LR
    A[Plan demand] --> B[Purchase materials]
    B --> C[Receive into inventory]
    C --> D[Plan production]
    D --> E[Consume materials]
    E --> F[Receive finished goods]
    F --> G[Sell and deliver]
    G --> H[Invoice customer]
    H --> I[Receive payment]
    I --> J[Review business results]
```

This cycle is the organizing idea behind the product. Each stage is handled by a relevant business area, but the user should be able to navigate between related records without losing context.

### 2.3 Product pillars

| Pillar                | User question                                                                           | Product outcome                                                             |
| --------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Commercial operations | What have we promised to buy or sell?                                                   | Purchase and sales documents with visible status and outstanding quantities |
| Inventory control     | What do we have, where is it, and what is available?                                    | Stock balances, reservations, and movement history                          |
| Production execution  | What are we making, what materials are needed, and what has been produced?              | BOMs, work orders, consumption, scrap, and output records                   |
| Financial control     | What do customers owe us, what do we owe suppliers, and what is our financial position? | Invoices, payments, journals, ledgers, and financial reports                |
| Management visibility | What needs attention and how is the business performing?                                | Dashboards, operational reports, and exception lists                        |

### 2.4 First-release product boundary

The first complete release is centered on:

- Organization and access setup.
- Product and business-partner master data.
- Procurement and goods receiving.
- Inventory and warehouse operations.
- Bills of Materials and work orders.
- Sales, delivery, invoicing, and customer receipts.
- Supplier bills and supplier payments.
- Basic double-entry accounting and financial reports.
- Dashboards, notifications, and audit history.

CRM, HRM, payroll, advanced supply chain, and full asset management are not required to complete the first business cycle.

---

## 3. Product Operating Model

### 3.1 Organization context

A user works inside an explicitly selected organization. All organization-owned information and actions are interpreted within that context.

For the initial demo, use one organization and one legal entity with multiple warehouses. The product should keep these concepts distinct so the experience can expand later without confusing a warehouse with a branch or legal entity.

Conceptual structure:

```mermaid
flowchart TD
    O[Organization]
    O --> LE[Legal Entity]
    LE --> B1[Branch A]
    LE --> B2[Branch B]
    B1 --> W1[Warehouse: Raw Materials]
    B1 --> W2[Warehouse: Finished Goods]
    B2 --> W3[Warehouse: Regional Store]
    O --> M[Organization Members]
    M --> R[Roles and Permissions]
```

The organization selector is part of the application shell. Changing the active organization must also change the visible data, navigation permissions, and relevant business settings.

### 3.2 Business roles and work ownership

The application should make it clear which team normally owns each activity. Ownership does not prevent collaboration; for example, a warehouse user may need to open a purchase order created by procurement.

| Business activity                 | Primary role                     | Common collaborating role |
| --------------------------------- | -------------------------------- | ------------------------- |
| Organization setup and access     | Administrator                    | Owner                     |
| Customer and quotation management | Sales                            | Manager                   |
| Purchase requisition and order    | Procurement                      | Department approver       |
| Goods receipt and stock movement  | Warehouse                        | Procurement               |
| BOM and production planning       | Production Planner               | Warehouse                 |
| Material consumption and output   | Production Operator / Supervisor | Warehouse                 |
| Delivery execution                | Warehouse                        | Sales                     |
| Invoicing, payment, and journals  | Accountant                       | Sales / Procurement       |
| Management reporting              | Owner / Management Viewer        | Department leads          |

### 3.3 Work should be document-centered

The core product experience is built around business documents rather than isolated edit forms.

A business document should answer:

- What is this document and what is its current status?
- Who or what is it for?
- Which organization, branch, and warehouse are involved?
- What are its lines, quantities, prices, and totals?
- What has already been completed?
- What remains outstanding?
- Which related documents came before or after it?
- What actions are currently permitted?
- Who created, changed, approved, or posted it?

Examples of central documents:

- Sales Order
- Purchase Order
- Goods Receipt
- Delivery Note
- Work Order
- Sales Invoice
- Supplier Bill
- Journal Entry

---

## 4. Information Architecture and Navigation

### 4.1 Recommended main navigation

The sidebar should be grouped by the way departments work. It should not expose every table or technical entity as a navigation item.

```text
ForgeERP
│
├── Overview
│
├── Sales
│   ├── Quotations
│   ├── Sales Orders
│   ├── Deliveries
│   ├── Sales Invoices
│   └── Customer Receipts
│
├── Procurement
│   ├── Purchase Requisitions
│   ├── Purchase Orders
│   ├── Goods Receipts
│   ├── Supplier Bills
│   └── Supplier Payments
│
├── Inventory
│   ├── Stock Overview
│   ├── Stock Movements
│   ├── Reservations
│   ├── Transfers
│   ├── Adjustments
│   ├── Stock Counts
│   └── Warehouses
│
├── Manufacturing
│   ├── Production Overview
│   ├── Bills of Materials
│   ├── Work Orders
│   ├── Material Issues
│   └── Production Outputs
│
├── Finance
│   ├── Finance Overview
│   ├── Chart of Accounts
│   ├── Journal Entries
│   ├── General Ledger
│   ├── Receivables
│   ├── Payables
│   └── Financial Reports
│
├── Business Partners
│   ├── Customers
│   └── Suppliers
│
├── Catalog
│   ├── Products
│   ├── Categories
│   └── Units of Measure
│
├── Reports
│
├── Notifications
│
└── Settings
    ├── Organization
    ├── Users and Roles
    ├── Branches
    ├── Warehouses and Locations
    ├── Fiscal Years and Periods
    ├── Taxes and Payment Terms
    └── Document Numbering
```

The exact grouping may be adjusted after the first usable UI is built. The product vocabulary and business ownership should remain consistent.

### 4.2 Navigation behavior

- The active organization is always visible in the application shell.
- The current section and page are visually identifiable.
- Sidebar items are filtered by the user's permissions.
- Hiding an item in the UI is not a substitute for backend authorization.
- A user should be able to reach related records from a document detail page.
- Page titles should use business language, such as **Purchase Orders**, not implementation language such as `purchase_order_records`.
- Breadcrumbs should show meaningful navigation context without becoming excessively deep.
- Settings and master-data configuration should not compete visually with frequent operational tasks.

### 4.3 Global application shell

The common shell consists of:

1. **Sidebar:** primary business navigation.
2. **Top bar:** organization context, global search, notifications, help (optional), and user menu.
3. **Breadcrumb row:** current location and parent context.
4. **Page heading:** page title, concise description, and primary action.
5. **Main content area:** page-specific list, dashboard, form, or document view.

The shell should work at common laptop widths and remain usable on tablet-sized screens. Responsive behavior must preserve access to core tasks rather than simply shrink the desktop sidebar.

### 4.4 Global search

Global search should be introduced after core records exist. It should help users find records by recognizable business identifiers.

Initial searchable record types:

- Product name or SKU.
- Customer or supplier name/code.
- Sales order number.
- Purchase order number.
- Goods receipt number.
- Work order number.
- Invoice number.

Search results should display the record type, document number or name, status where applicable, and a short contextual identifier. Results must always respect the active organization and the user's access scope.

### 4.5 Common navigation destinations

From any relevant business document, users should be able to navigate to:

- Its customer or supplier.
- Its product or service lines.
- Its source document.
- Its downstream documents.
- Its related stock movements.
- Its related journal entry, when applicable.
- Its activity history.

This connected navigation is a major part of the ERP experience.

---

## 5. Shared Page and Interaction Patterns

ForgeERP should use a small set of repeatable page patterns. A user who understands one module should immediately understand another.

### 5.1 List page

Used for quotations, orders, purchase orders, goods receipts, work orders, invoices, products, customers, suppliers, and similar collections.

Recommended structure:

```text
Page title                              [Primary action]
Short page description

[Search] [Status] [Date range] [More filters] [Reset]

┌──────────────────────────────────────────────────────────────┐
│ Reference │ Name / Party │ Date │ Amount / Qty │ Status │ ... │
├──────────────────────────────────────────────────────────────┤
│ ...                                                          │
└──────────────────────────────────────────────────────────────┘

Showing N of M records                     [Pagination]
```

List page requirements:

- One clear primary action.
- Search and filters relevant to the entity.
- Sensible default sort, usually newest or most recently updated first.
- Pagination for large lists.
- Status labels that do not rely on color alone.
- Row actions limited to appropriate and permitted tasks.
- Useful empty, loading, error, and no-results states.
- Filters should be retained when returning from a record detail page where practical.

### 5.2 Create and edit form

Forms should be arranged around the business task, not the underlying database table.

Typical document form sections:

1. Document information.
2. Customer, supplier, or operational party.
3. Warehouse, delivery, or production context.
4. Line items.
5. Pricing, tax, or quantity summary.
6. Terms, notes, and attachments (where supported).

Form expectations:

- Use searchable selection controls for long product and partner lists.
- Support adding, removing, and editing multiple lines.
- Show relevant unit, price, and quantity context.
- Calculate visible subtotals and totals consistently.
- Validate fields inline and show a concise form-level summary where useful.
- Preserve unsaved input when recoverable validation or network errors occur.
- Make Save Draft and Submit/Confirm distinct actions when both exist.
- Never imply a posted or irreversible operation succeeded before the server confirms it.

### 5.3 Document detail page

The document detail page is the most important shared interaction pattern in ForgeERP.

Suggested layout:

```text
[Document type]  DOCUMENT-NUMBER              [Status]
Party / short context                         [Available actions]

[Summary] [Items] [Related Documents] [Activity]

Document details              Totals / Key quantities
Line items                    Current fulfillment state
Terms and references          Remaining quantity / balance

Related documents / activity timeline
```

The actual tabs may vary by document type. Keep the first view focused on the document's identity, current state, business impact, and next action.

Every document detail page should show:

- Document number and status.
- Relevant date(s).
- Customer, supplier, product, warehouse, or work-order context.
- Line items and totals.
- Created/updated information.
- Permitted next actions.
- Related documents.
- Activity history.

### 5.4 Operational action pattern

Actions such as Confirm Order, Approve Purchase Order, Post Goods Receipt, Release Work Order, Post Invoice, and Reverse Journal Entry must be treated as business operations, not generic edits.

An operation should:

1. Be available only when the current state permits it.
2. Be available only to an authorized user.
3. Explain important consequences before irreversible actions.
4. Ask for required supporting information, such as a date, warehouse, reason, or quantity.
5. Show a clear result after server confirmation.
6. Refresh or update affected records so the user sees the new state.

### 5.5 Status presentation

Use clear labels with text and semantic styling. Do not rely on color alone.

| Status family     | Example labels                          | Meaning                                                     |
| ----------------- | --------------------------------------- | ----------------------------------------------------------- |
| Draft             | Draft                                   | Work in progress; generally editable                        |
| Awaiting action   | Submitted, Pending Approval             | Waiting for another user or step                            |
| Active            | Confirmed, Released, In Progress        | Business execution has started                              |
| Partial           | Partially Received, Partially Fulfilled | Some but not all expected quantity is complete              |
| Complete          | Received, Fulfilled, Completed, Closed  | Business work is complete according to the document's rules |
| Exceptional       | Rejected, On Hold, Cancelled            | Requires attention or is no longer proceeding normally      |
| Financial posting | Posted, Reversed                        | Financial or inventory effect has been recorded             |

Statuses are document-specific. Do not force every entity into one universal state machine.

### 5.6 Destructive and irreversible actions

- Delete should be limited to eligible drafts and configuration records.
- Cancel, reject, reverse, and post should be separate business actions.
- A posted document must not expose an ordinary Edit or Delete action.
- A reversal should require a reason and display a link to the original transaction.
- Confirmation dialogs should clearly state the impact, not just ask “Are you sure?”.

---

## 6. Module Experience Blueprints

This section maps each product module to its main user-facing surfaces and responsibilities. Detailed field and validation requirements remain in `product-specs.md` and the future module specifications.

### 6.1 Overview

**Purpose:** Give users a useful starting point for their role and organization.

Primary surfaces:

- Executive Overview.
- My Pending Actions.
- Operational Alerts.
- Recent Activity.

Executive content should be permission-aware and may include:

- Sales this month.
- Purchase expenditure this month.
- Outstanding receivables.
- Outstanding payables.
- Inventory valuation.
- Open work orders.
- Low-stock items.
- Orders awaiting fulfillment.
- Pending approvals.

The overview is a summary and navigation surface, not an alternative accounting or inventory source of truth. Every KPI should link to the relevant report or records.

### 6.2 Sales

**Primary users:** Sales Executive, Sales Manager, Accountant, Warehouse.

**Main surfaces:**

- Sales Overview.
- Quotations List and Detail.
- Sales Orders List and Detail.
- Delivery List and Detail.
- Sales Invoices List and Detail.
- Customer Receipts List and Detail.

**Sales order detail should make visible:**

- Customer and delivery destination.
- Requested date.
- Product lines, ordered quantities, and prices.
- Reserved, delivered, invoiced, and outstanding quantities where applicable.
- Linked quotation.
- Linked deliveries.
- Linked invoice(s).
- Linked customer receipt(s), where relevant.
- Activity and approval history.

**Primary user tasks:**

- Create quotation or direct sales order.
- Submit or approve an order when required.
- Confirm order.
- Check stock availability.
- Review shortages or backorders.
- Create full or partial delivery.
- Generate invoice for eligible quantities.
- Record and allocate customer receipt.

### 6.3 Procurement

**Primary users:** Procurement Officer, Approver, Warehouse, Accountant.

**Main surfaces:**

- Procurement Overview.
- Purchase Requisitions List and Detail.
- Purchase Orders List and Detail.
- Goods Receipts List and Detail.
- Supplier Bills List and Detail.
- Supplier Payments List and Detail.

**Purchase order detail should make visible:**

- Supplier and delivery warehouse.
- Ordered products and quantities.
- Unit prices, discounts, taxes, and total.
- Expected receipt date.
- Received, rejected, and outstanding quantities.
- Linked goods receipts.
- Linked supplier bill(s).
- Approval and activity history.

**Primary user tasks:**

- Create a requisition or direct purchase order.
- Submit and approve the order.
- Record supplier placement or dispatch status.
- Create partial or complete goods receipts.
- Inspect receipt discrepancies.
- Record supplier bill.
- Review purchase order / receipt / bill matching.
- Record supplier payment.

### 6.4 Inventory

**Primary users:** Warehouse Officer, Procurement, Production, Sales, Accountant.

**Main surfaces:**

- Stock Overview.
- Product Stock Detail.
- Warehouse List and Detail.
- Stock Movement Ledger.
- Reservations.
- Transfers.
- Adjustments.
- Stock Counts.

**Stock overview should answer:**

- Which product is this?
- Which warehouse holds it?
- What is on hand?
- What is reserved?
- What is available?
- What is incoming or expected, if displayed?
- Is the item below its reorder level?

The UI must distinguish physical stock from reserved and available stock. Expected future supply must not be presented as physical on-hand inventory.

**Product stock detail should include:**

- Product identity and base unit.
- Warehouse-by-warehouse balances.
- On-hand, reserved, and available quantities.
- Recent stock movements.
- Open reservations.
- Related purchase receipts.
- Related production issues and outputs.
- Related sales deliveries.

**Primary user tasks:**

- Receive purchased goods.
- Issue material to production.
- Transfer stock between warehouses.
- Process approved adjustments.
- Perform a stock count and review variances.
- Inspect why a balance has its current value.

### 6.5 Manufacturing

**Primary users:** Production Planner, Production Supervisor, Production Operator, Warehouse.

**Main surfaces:**

- Production Overview.
- BOM List and Detail.
- Work Orders List and Detail.
- Material Requirements.
- Material Issues.
- Production Outputs.

**BOM detail should make visible:**

- Finished product.
- Revision and status.
- Effective date, if used.
- Component lines and required quantities.
- Units of measure.
- Scrap assumptions, if configured.
- Work-order usage history where useful.

**Work order detail should make visible:**

- Work order number and finished product.
- Planned quantity and expected dates.
- Selected BOM revision.
- Required material quantities.
- Material availability and shortage.
- Reserved, issued, and actually consumed quantities.
- Scrap quantity.
- Completed output and remaining output.
- Finished-goods warehouse.
- Related inventory movements.
- Production activity and status.

**Primary user tasks:**

- Create or revise BOM.
- Create work order.
- Check material requirements.
- Review shortages.
- Release work order.
- Reserve or issue materials.
- Record consumption and scrap.
- Record partial or complete output.
- Close work order after required checks.

### 6.6 Finance

**Primary users:** Accountant, Finance Manager, Owner / Management Viewer.

**Main surfaces:**

- Finance Overview.
- Chart of Accounts.
- Journal Entries List and Detail.
- General Ledger.
- Accounts Receivable.
- Accounts Payable.
- Trial Balance.
- Profit and Loss.
- Balance Sheet.
- Inventory Valuation.

**Finance overview should make visible:**

- Cash and bank position, where accounts are configured.
- Outstanding receivables.
- Outstanding payables.
- Revenue and expense summary for a selected period.
- Recent posted journals.
- Unusual or pending finance tasks.

**Journal entry detail should make visible:**

- Journal number and posting date.
- Source document reference, if generated from another module.
- Account lines and debit/credit amounts.
- Total debits and credits.
- Posting status.
- Reversal reference, where applicable.
- Creator, poster, and activity history.

Financial reports must use posted records and clearly state their reporting date or period, organization/legal-entity scope, and currency. Reports should not imply unsupported statutory compliance.

### 6.7 Business Partners

**Primary users:** Sales, Procurement, Accountant, Administrator.

Customer and supplier records should be accessible from a shared Business Partners area while preserving their distinct relationship details.

**Customer detail:**

- Identity and customer code.
- Contact persons and addresses.
- Payment terms and credit information, if configured.
- Sales quotations and orders.
- Deliveries and invoices.
- Receipts and outstanding balance.

**Supplier detail:**

- Identity and supplier code.
- Contact persons and addresses.
- Payment terms.
- Purchase orders and goods receipts.
- Supplier bills and payments.
- Outstanding payable balance.

Sensitive information, such as bank details or credit settings, should be visible only to permitted roles.

### 6.8 Catalog

**Primary users:** Administrator, Catalog Manager, Sales, Procurement, Production.

**Main surfaces:**

- Product List and Detail.
- Product Categories.
- Units of Measure.

**Product detail should include:**

- SKU and product name.
- Product type and category.
- Base unit of measure.
- Tracking policy, where supported.
- Purchase and sales defaults, where configured.
- Reorder settings.
- Stock by warehouse.
- BOM usage or composition links, where applicable.
- Related purchase, production, and sales activity.

A product page should connect master data to actual business usage. It should not become an independent source of stock truth.

### 6.9 Reports

**Purpose:** Provide filtered, repeatable views for operational and management questions.

Initial report groups:

- Sales: sales by period, customer, and product; open orders; delivery status.
- Procurement: purchases by supplier and period; open purchase orders; overdue receipts.
- Inventory: stock on hand, stock movement, low stock, stock valuation.
- Manufacturing: open work orders, material shortages, consumption, output.
- Finance: receivables aging, payables aging, trial balance, general ledger, P&L, balance sheet.

Every report should state:

- Date range or as-of date.
- Organization and relevant branch/warehouse scope.
- Currency or unit context.
- Applied filters.
- Whether it is based on posted or draft operational records.

Export is an action on a report, not a separate business module.

### 6.10 Notifications and activity

Notifications should direct the user to something actionable.

Examples:

- Purchase order awaiting approval.
- Goods receipt requires review.
- Work order has material shortage.
- Sales order has insufficient stock.
- Invoice is overdue.
- Stock is below reorder level.

Activity history records what happened to a particular document. Notifications are user-facing prompts; audit history is the record of actions and should not be treated as the same feature.

### 6.11 Settings

Settings are used less frequently than operational modules and should remain separate from daily work navigation.

Initial settings surfaces:

- Organization profile.
- Branches.
- Users and roles.
- Warehouses and locations.
- Product categories and units.
- Fiscal years and periods.
- Currency, timezone, and locale.
- Payment terms and basic tax codes.
- Document numbering.

Configuration changes that affect already posted records must be restricted or handled through explicit effective-dated changes where appropriate.

---

## 7. Conceptual Business Record Map

This section describes the product's important records and their relationships at a conceptual level. It is not a database schema or a complete ERD.

### 7.1 Main records

| Area              | Main records                                                                                 | Why they exist                                           |
| ----------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Organization      | Organization, Legal Entity, Branch, Membership, Role                                         | Defines business ownership and user context              |
| Catalog           | Product, Category, Unit of Measure                                                           | Defines what the business buys, stores, makes, and sells |
| Business partners | Customer, Supplier, Contact, Address                                                         | Defines the external parties involved in transactions    |
| Sales             | Quotation, Sales Order, Delivery, Sales Invoice, Customer Receipt                            | Captures customer demand and fulfillment                 |
| Procurement       | Purchase Requisition, Purchase Order, Goods Receipt, Supplier Bill, Supplier Payment         | Captures purchasing and supplier settlement              |
| Inventory         | Warehouse, Location, Stock Movement, Stock Balance, Reservation, Transfer, Adjustment, Count | Captures where stock is and how it changes               |
| Manufacturing     | BOM, BOM Revision, Work Order, Material Issue, Consumption, Production Output                | Captures product composition and production execution    |
| Finance           | Account, Journal Entry, Journal Line, Fiscal Period, Payment Allocation                      | Captures financial consequences and balances             |
| Shared            | Document Number, Attachment, Activity, Audit Record, Notification                            | Supports traceability and user operations                |

### 7.2 High-level relationship map

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER_MEMBERSHIP : has
    ORGANIZATION ||--o{ LEGAL_ENTITY : contains
    LEGAL_ENTITY ||--o{ BRANCH : operates
    BRANCH ||--o{ WAREHOUSE : contains

    ORGANIZATION ||--o{ PRODUCT : owns
    PRODUCT }o--|| UNIT_OF_MEASURE : uses
    ORGANIZATION ||--o{ CUSTOMER : serves
    ORGANIZATION ||--o{ SUPPLIER : purchases_from

    CUSTOMER ||--o{ SALES_ORDER : places
    SALES_ORDER ||--o{ DELIVERY : fulfilled_by
    DELIVERY ||--o{ SALES_INVOICE : billed_by
    SALES_INVOICE ||--o{ CUSTOMER_RECEIPT_ALLOCATION : settled_by

    SUPPLIER ||--o{ PURCHASE_ORDER : receives
    PURCHASE_ORDER ||--o{ GOODS_RECEIPT : fulfilled_by
    PURCHASE_ORDER ||--o{ SUPPLIER_BILL : billed_by
    SUPPLIER_BILL ||--o{ SUPPLIER_PAYMENT_ALLOCATION : settled_by

    WAREHOUSE ||--o{ STOCK_MOVEMENT : records
    PRODUCT ||--o{ STOCK_MOVEMENT : moves
    PRODUCT ||--o{ BOM_COMPONENT : component
    BOM ||--o{ BOM_COMPONENT : contains
    PRODUCT ||--o{ BOM : produced_as
    BOM ||--o{ WORK_ORDER : selected_for
    WORK_ORDER ||--o{ MATERIAL_ISSUE : consumes
    WORK_ORDER ||--o{ PRODUCTION_OUTPUT : produces

    LEGAL_ENTITY ||--o{ JOURNAL_ENTRY : posts
    JOURNAL_ENTRY ||--|{ JOURNAL_LINE : contains
```

The diagram is intentionally simplified. Actual document relationships, partial fulfillment, multiple invoices, allocations, and corrections may require more detailed modeling in the database specification.

### 7.3 Product master data versus transaction snapshots

Master data describes the current reusable business record. Transaction documents preserve the business values that applied when the transaction was confirmed or posted.

Examples:

- A product's current display name can change, but a posted invoice should preserve the invoiced description.
- A supplier's current address can change, but a historical purchase document should preserve the relevant delivery/billing details.
- A product's default price can change, but an already confirmed sales order should retain its agreed price.
- A BOM may be revised, but an existing work order must remain tied to the BOM revision selected for it.

This distinction should be visible in the product experience: users may navigate from a document to its current master record, while the document continues to display its transaction-time snapshot.

### 7.4 Source documents and downstream documents

A document should identify where it came from and what it produced.

Examples:

- Quotation → Sales Order.
- Sales Order → Delivery → Sales Invoice → Customer Receipt.
- Purchase Requisition → Purchase Order → Goods Receipt → Supplier Bill → Supplier Payment.
- BOM Revision → Work Order → Material Issue / Consumption → Production Output.
- Source transaction → Journal Entry.

Not every document relationship is one-to-one. Partial receipts, deliveries, invoices, and payments must be visible as multiple related records where applicable.

---

## 8. Core End-to-End User Journeys

These journeys describe what users should experience across the application. The product specification remains the authority for detailed acceptance criteria and exceptional rules.

### 8.1 Journey A — Set up a new organization

**Primary actor:** Organization Owner / Administrator

1. Create the organization profile.
2. Set country, timezone, base currency, and fiscal-year preference.
3. Create or confirm the initial legal entity.
4. Create operating branches if needed.
5. Create raw-material and finished-goods warehouses.
6. Configure units of measure, categories, payment terms, and tax codes.
7. Invite team members.
8. Assign roles and permissions.
9. Review the organization setup checklist.

**User outcome:** The organization is ready to create master data and run business transactions.

### 8.2 Journey B — Prepare catalog and business partners

**Primary actors:** Administrator / Catalog Manager / Sales / Procurement

1. Create product categories and units.
2. Create raw materials, semi-finished goods, and finished products.
3. Assign SKUs and product tracking settings.
4. Configure relevant reorder settings and default purchase/sales information.
5. Create suppliers and their contact/address details.
6. Create customers and their contact/address details.
7. Review each record and ensure it is active for use.

**User outcome:** Sales, procurement, inventory, and production can use consistent master data.

### 8.3 Journey C — Purchase and receive raw materials

**Primary actors:** Procurement Officer → Approver → Warehouse Officer → Accountant

```mermaid
flowchart TD
    A[Need for material identified] --> B[Create requisition or purchase order]
    B --> C{Approval required?}
    C -- Yes --> D[Submit for approval]
    D --> E[Approve or reject]
    E -- Reject --> X[Revise or cancel]
    E -- Approve --> F[Place purchase order]
    C -- No --> F
    F --> G[Create goods receipt]
    G --> H[Record accepted and rejected quantities]
    H --> I[Post receipt]
    I --> J[Inventory stock increases]
    J --> K[Record supplier bill]
    K --> L[Match order, receipt, and bill]
    L --> M[Post supplier bill]
    M --> N[Record and allocate supplier payment]
```

**User outcome:** The raw material is physically recorded in the correct warehouse, the purchase documents are linked, and the supplier liability/payment can be traced.

### 8.4 Journey D — Manufacture finished goods

**Primary actors:** Production Planner → Warehouse Officer → Production Supervisor

```mermaid
flowchart TD
    A[Review demand or replenishment need] --> B[Select finished product]
    B --> C[Select active BOM revision]
    C --> D[Create work order]
    D --> E[Calculate component requirements]
    E --> F[Review material availability]
    F --> G{Materials available?}
    G -- No --> H[Review shortage / initiate procurement]
    H --> F
    G -- Yes --> I[Release work order]
    I --> J[Reserve or issue materials]
    J --> K[Record actual consumption and scrap]
    K --> L[Record production output]
    L --> M[Receive finished goods into warehouse]
    M --> N[Review and close work order]
```

**User outcome:** The business can trace the finished quantity back to the work order, BOM revision, and materials consumed.

### 8.5 Journey E — Sell and collect payment

**Primary actors:** Sales Executive → Warehouse Officer → Accountant

```mermaid
flowchart TD
    A[Customer demand] --> B[Create quotation or sales order]
    B --> C[Confirm customer, items, prices and dates]
    C --> D{Approval required?}
    D -- Yes --> E[Submit and approve]
    E --> F[Confirm order]
    D -- No --> F
    F --> G[Check and reserve stock]
    G --> H{Available quantity?}
    H -- No --> I[Record shortage / backorder / production need]
    I --> G
    H -- Yes --> J[Prepare delivery]
    J --> K[Post full or partial delivery]
    K --> L[Create eligible invoice]
    L --> M[Post invoice]
    M --> N[Record customer receipt]
    N --> O[Allocate receipt to invoice]
```

**User outcome:** Sales can trace customer demand through delivery and billing, while finance can see the invoice and settlement state.

### 8.6 Journey F — Investigate a stock balance

**Primary actor:** Warehouse Officer / Production Planner / Accountant

1. Open Stock Overview.
2. Search for a product or SKU.
3. Select the warehouse or view all warehouses.
4. Review on-hand, reserved, and available quantities.
5. Open the stock movement ledger.
6. Filter by date and movement type.
7. Open a movement to inspect its source document.
8. Navigate to the source purchase receipt, production issue/output, transfer, adjustment, or delivery.

**User outcome:** The user can explain why the current stock balance has its value without editing a quantity directly.

### 8.7 Journey G — Review financial position

**Primary actor:** Accountant / Owner

1. Select the organization/legal entity and reporting period.
2. Review cash/bank, receivables, and payables summaries where configured.
3. Open the Trial Balance.
4. Inspect account balances.
5. Drill into the General Ledger for an account.
6. Open a journal entry.
7. Navigate to its source business document where one exists.
8. Review P&L and Balance Sheet for the same reporting scope.

**User outcome:** Management can review financial results and trace balances to posted entries and source transactions.

### 8.8 Journey H — Correct a posted transaction

**Primary actor:** Authorized Accountant / Administrator / Warehouse Supervisor, depending on transaction type

1. Open the original posted document.
2. Review why it is incorrect and inspect downstream dependencies.
3. Select the permitted reversal or correction action.
4. Enter a reason and any required correction details.
5. Review the impact summary.
6. Confirm the correction.
7. Open the generated correcting record.
8. Verify the original record remains available and unchanged.

**User outcome:** The current position is corrected while the business history remains understandable and auditable.

---

## 9. Cross-Module Visibility and Linkage

The product should feel integrated because a user can move from one business record to the next without manually searching for identifiers.

### 9.1 Document relationship panel

A common Related Documents panel should be available on key transaction details.

Example for a purchase order:

```text
Purchase Order PO-2026-000014
│
├── Goods Receipt GRN-2026-000021   (Partially Received)
├── Goods Receipt GRN-2026-000026   (Received)
└── Supplier Bill BILL-2026-000009  (Posted)
    └── Supplier Payment PAY-2026-000006 (Partially Allocated)
```

Example for a work order:

```text
Work Order WO-2026-000008
│
├── BOM: OFFICE-DESK / Revision 02
├── Material Issue MI-2026-000012
├── Consumption Record CONS-2026-000008
├── Production Output OUT-2026-000007
└── Finished Goods Receipt / Stock Movement
```

These are illustrative labels; exact document types and numbering should be finalized in the relevant module specifications.

### 9.2 Cross-module navigation rules

- Related document links should open the correct document detail page.
- A user should not lose their organization context when following a link.
- If the user lacks permission to view a related record, the UI should explain that access is restricted rather than expose its content.
- A missing related document should be shown as unavailable or not yet created, not as a broken link.
- Where several related records exist, show a count and a concise list.
- Related documents should distinguish source, downstream, and supporting records.

### 9.3 Traceability expectations

For the core business cycle, a reviewer should be able to start at any major document and navigate to the important records before and after it.

Examples:

- From a sales invoice to its delivery and sales order.
- From a goods receipt to its purchase order and supplier.
- From a work order to its BOM, materials, and output.
- From a journal entry to its source invoice, bill, payment, or inventory event when applicable.
- From a product to stock movements and transactions using the product.

---

## 10. Dashboard and Landing Experiences

Dashboards should help users decide what to do next. They should not become collections of decorative charts.

### 10.1 Executive overview

Recommended information blocks:

| Block               | What it answers                                | Primary destination            |
| ------------------- | ---------------------------------------------- | ------------------------------ |
| Sales summary       | How much have we sold in the selected period?  | Sales report                   |
| Purchase summary    | How much have we purchased?                    | Procurement report             |
| Receivables         | How much do customers owe?                     | Receivables                    |
| Payables            | How much do we owe suppliers?                  | Payables                       |
| Inventory valuation | What is the estimated value of recorded stock? | Inventory valuation report     |
| Production status   | What work is open or delayed?                  | Work orders                    |
| Low-stock list      | Which items need attention?                    | Stock overview / product stock |
| Pending approvals   | Which decisions are waiting?                   | Relevant approval queues       |

The dashboard must define the date range and scope behind every metric. A KPI should never imply a financial figure that cannot be reconciled to the underlying records.

### 10.2 Operational landing pages

Operational modules may have focused landing pages showing:

- Items awaiting my action.
- Draft documents recently edited.
- Documents submitted for approval.
- Overdue or delayed documents.
- Partial fulfillment or receipt exceptions.
- Low-stock or material-shortage alerts.
- Recently completed activity.

### 10.3 Role-aware starting points

| Role                | Useful default landing content                                                            |
| ------------------- | ----------------------------------------------------------------------------------------- |
| Owner / Director    | Executive KPIs, critical alerts, approvals, recent business activity                      |
| Administrator       | Organization setup, users, role configuration, setup checklist                            |
| Sales               | Quotations, open sales orders, orders awaiting delivery, overdue invoices where permitted |
| Procurement         | Requisitions, purchase orders awaiting action, overdue receipts, supplier bills           |
| Warehouse           | Pending receipts, issues, transfers, stock alerts, open counts                            |
| Production Planner  | Open work orders, material shortages, planned start dates, overdue jobs                   |
| Production Operator | Assigned or active work orders, material issue and output tasks                           |
| Accountant          | Supplier bills, customer invoices, receipts/payments, unposted journals, period status    |

The first release can use one common dashboard with role-aware sections. Separate dashboards for every role are not required initially.

---

## 11. Product Vocabulary and Naming

Consistent terminology reduces confusion across departments.

### 11.1 Preferred terms

| Use this term           | Avoid inconsistent alternatives                                     |
| ----------------------- | ------------------------------------------------------------------- |
| Product                 | Item / SKU record (unless referring specifically to a code)         |
| SKU                     | Product Code, Stock Code, Item No. mixed arbitrarily                |
| Warehouse               | Store, Stock Room, Godown mixed as system terms                     |
| On Hand                 | Physical stock quantity                                             |
| Reserved                | Quantity committed to a demand or operation                         |
| Available               | On Hand less Reserved, according to the stock policy                |
| Purchase Order          | PO / Purchase Request used as if they mean the same thing           |
| Goods Receipt           | GRN / Receiving used inconsistently as the user-facing name         |
| Delivery                | Delivery Note / Dispatch mixed inconsistently                       |
| Supplier Bill           | Supplier Invoice / Vendor Bill used inconsistently                  |
| Customer Receipt        | Payment received from a customer                                    |
| Supplier Payment        | Payment made to a supplier                                          |
| Work Order              | Production Order used interchangeably without a defined distinction |
| Bill of Materials (BOM) | Recipe / Material List as the official feature name                 |
| Journal Entry           | Journal / Voucher used inconsistently as the document name          |

Abbreviations such as PO, GRN, BOM, and SKU may be used after the full term has been introduced.

### 11.2 Quantity and money presentation

- Always show a quantity with its unit where ambiguity is possible.
- Do not add unlike units together.
- Show currency with financial amounts.
- Distinguish unit price, line total, subtotal, tax, discount, and grand total.
- Avoid showing unexplained negative quantities or amounts; indicate whether they are returns, reversals, or adjustments.
- Use consistent decimal precision and rounding presentation.

### 11.3 Dates and time

- Use the organization's configured timezone for presentation.
- Display transaction date separately from timestamp metadata where they represent different concepts.
- Use a consistent date format throughout the application.
- Show the period or as-of date on reports.

---

## 12. Visual and Interaction Direction

### 12.1 Design identity

ForgeERP will use a **customized shadcn/ui-based design system**. shadcn/ui provides the starting primitives and implementation approach; the product's typography, colors, spacing, component variants, table density, and interaction behavior define the final identity.

The interface should communicate:

- Professionalism.
- Operational clarity.
- Reliability.
- Calm, focused information hierarchy.
- Efficient work for repeated daily tasks.

### 12.2 Application-wide consistency

All product surfaces should share:

- Color and semantic status tokens.
- Typography and heading hierarchy.
- Spacing scale.
- Border, radius, and shadow conventions.
- Form-control dimensions.
- Button hierarchy and variants.
- Table density and interaction behavior.
- Dialog, drawer, dropdown, and popover behavior.
- Loading, empty, success, warning, and error patterns.
- Keyboard focus and accessibility behavior.

No business module should independently create its own visual style for common controls.

### 12.3 Information density

ERP work is data-heavy. The design should support compact, scannable tables while preserving readability.

- Use compact table rows for high-volume operational lists.
- Keep key identifiers and statuses easy to scan.
- Align numeric quantities and monetary values consistently.
- Right-align financial amounts where that improves comparison.
- Use sticky table headers when useful on long lists.
- Avoid excessive cards around every data block.
- Reserve prominent visual treatment for important state, risk, or next action.

### 12.4 Action hierarchy

Each page should have a clear primary action and a restrained number of secondary actions.

Examples:

- Sales Orders: Create Sales Order.
- Purchase Orders: Create Purchase Order.
- Stock Overview: View Product Stock or Create Transfer, depending on context.
- Work Orders: Create Work Order.
- Journal Entries: Create Journal Entry.

Posting, approval, cancellation, and reversal actions should be visually distinct from ordinary editing actions.

### 12.5 Accessibility and responsive use

- Core forms and navigation must be keyboard operable.
- Inputs and icon-only controls must have accessible labels.
- Status must not rely on color alone.
- Errors must be understandable to the user.
- Main desktop workflows should remain usable on common laptop widths.
- Tablet layouts should preserve essential actions and data access.
- A separate mobile application is not part of the initial product boundary.

---

## 13. First-Release Screen Inventory

This inventory helps turn the product structure into an implementation backlog. It is a screen checklist, not a requirement to build every screen at once.

| Area          | Screen                                       | Main purpose                                | Priority |
| ------------- | -------------------------------------------- | ------------------------------------------- | -------- |
| Access        | Login                                        | Authenticate user                           | P0       |
| Access        | Organization selector                        | Choose active organization                  | P0       |
| Overview      | Main dashboard                               | Show KPIs and work requiring attention      | P0       |
| Organization  | Organization profile                         | Configure business identity and preferences | P0       |
| Organization  | Users and roles                              | Manage members and permissions              | P0       |
| Catalog       | Products list                                | Search and manage products                  | P0       |
| Catalog       | Product detail                               | Inspect product settings and stock usage    | P0       |
| Catalog       | Product form                                 | Create/update product master data           | P0       |
| Partners      | Customers list/detail/form                   | Manage customer information                 | P0       |
| Partners      | Suppliers list/detail/form                   | Manage supplier information                 | P0       |
| Inventory     | Stock overview                               | Inspect stock by product and warehouse      | P0       |
| Inventory     | Product stock detail                         | Inspect balances and movement history       | P0       |
| Inventory     | Stock movement list/detail                   | Trace stock changes                         | P0       |
| Inventory     | Transfer form/detail                         | Move stock between warehouses               | P0       |
| Inventory     | Adjustment form/detail                       | Record authorized stock correction          | P0       |
| Procurement   | Purchase orders list/detail/form             | Manage purchasing documents                 | P0       |
| Procurement   | Goods receipts list/detail/form              | Receive purchased goods                     | P0       |
| Procurement   | Supplier bills list/detail/form              | Record supplier obligations                 | P0       |
| Procurement   | Supplier payments list/detail/form           | Record supplier settlement                  | P0       |
| Manufacturing | BOM list/detail/form                         | Define product composition                  | P0       |
| Manufacturing | Work orders list/detail/form                 | Plan and execute production                 | P0       |
| Manufacturing | Material issue/consumption                   | Record materials used                       | P0       |
| Manufacturing | Production output                            | Record finished production                  | P0       |
| Sales         | Quotations list/detail/form                  | Prepare customer offers                     | P0       |
| Sales         | Sales orders list/detail/form                | Manage customer demand                      | P0       |
| Sales         | Deliveries list/detail/form                  | Record customer fulfillment                 | P0       |
| Sales         | Sales invoices list/detail/form              | Bill delivered/eligible quantities          | P0       |
| Sales         | Customer receipts list/detail/form           | Record and allocate receipts                | P0       |
| Finance       | Chart of Accounts                            | Manage accounts                             | P0       |
| Finance       | Journal entries list/detail/form             | Record and post journals                    | P0       |
| Finance       | General Ledger                               | Inspect account activity                    | P0       |
| Finance       | Trial Balance                                | Validate account balances                   | P0       |
| Finance       | P&L and Balance Sheet                        | Review financial performance and position   | P0       |
| Reports       | Report index and report views                | Access operational and finance reports      | P0       |
| Shared        | Notifications                                | Review actionable notifications             | P0       |
| Shared        | Activity history                             | Understand document changes                 | P0       |
| Settings      | Warehouses and locations                     | Configure inventory locations               | P0       |
| Settings      | Units, categories, fiscal periods, numbering | Configure core business behavior            | P0       |

### 13.1 Screen implementation order

Build the application in vertical slices. A screen is valuable when it participates in a working workflow, not merely because it exists in the navigation.

Recommended sequence:

1. Application shell, login, organization selector, and role-aware navigation.
2. Product, customer, and supplier list/detail/forms.
3. Warehouse and stock overview.
4. Purchase order and goods receipt workflow.
5. BOM and work order workflow.
6. Sales order and delivery workflow.
7. Supplier bills, sales invoices, receipts, and payments.
8. Finance reports and dashboard.
9. Notifications, exports, and polish.

Sprint sequencing and the confirmation/consent gate are tracked in `docs/sdd/sprint-plan.md`. Each slice must be specified and confirmed before implementation starts.

---

## 14. Demo Story and Product Walkthrough

The portfolio demo should tell one coherent story rather than show unrelated sample screens.

### 14.1 Demo company

**Northstar Furniture Works**  
Industry: Furniture manufacturing  
Country: Bangladesh  
Base currency: BDT  
Timezone: Asia/Dhaka

### 14.2 Demo roles

- Administrator.
- Sales user.
- Procurement user.
- Warehouse user.
- Production planner/operator.
- Accountant.
- Management viewer.

### 14.3 Demo data

- Two warehouses: Raw Materials and Finished Goods.
- Eight to twelve raw-material products.
- Three to five finished products.
- Three suppliers.
- Three customers.
- Two or three active BOMs.
- A small set of purchase orders, goods receipts, work orders, sales orders, deliveries, invoices, and payments.
- A simple chart of accounts and realistic posted journal examples.

### 14.4 Recommended walkthrough script

1. Log in as Administrator and show the organization, warehouses, and roles.
2. Open the product catalog and inspect a raw material and a finished product.
3. Log in as Procurement and create a purchase order for materials.
4. Log in as Warehouse and receive the purchased materials.
5. Open the stock ledger and show the receipt movement.
6. Log in as Production Planner and open a BOM.
7. Create and release a work order for a finished product.
8. Record material issue/consumption and production output.
9. Open finished-goods stock and verify the new quantity.
10. Log in as Sales and create/confirm an order for a customer.
11. Create and post a delivery.
12. Create and post the sales invoice.
13. Log in as Accountant and record a customer receipt.
14. Open the journal entry and financial reports.
15. Show the linked records and activity history to demonstrate traceability.

This walkthrough should be possible using seeded records and a small number of guided actions. It should not depend on hidden database edits.

---

## 15. Product Decisions and Boundaries

The following boundaries keep the product understandable and prevent early scope expansion.

### 15.1 One product, not a suite of separate apps

Sales, procurement, inventory, manufacturing, and finance are sections of one business application. They should share organization context, navigation, master data, and document linking.

### 15.2 One consistent way to work with documents

List, form, detail, action, and activity patterns should remain consistent. A user should not need to relearn the interface for every module.

### 15.3 The user sees business concepts, not implementation concepts

Avoid exposing technical artifacts such as database tables, internal IDs, job queues, or module names in ordinary workflows. Show meaningful document numbers, product codes, statuses, quantities, dates, and counterparties.

### 15.4 Keep the first release focused

Do not add CRM, payroll, advanced warehouse automation, configurable workflow builders, or advanced analytics before the core business cycle is reliable.

### 15.5 Do not confuse a dashboard with the product

Dashboards summarize activity. The product's real value is in the complete transaction workflows and traceable records behind those summaries.

### 15.6 Do not expose editable balances as a substitute for transactions

Users should correct stock through an authorized adjustment or count workflow, not by typing a new on-hand balance. Financial balances should come from posted journals, not editable totals.

### 15.7 Preserve business history

Confirmed and posted records must retain their transaction-time values. Corrections should be traceable and should not erase the original record.

---

## 16. Product Validation Checklist

Use this checklist during product review and release acceptance.

### Navigation and usability

- [ ] A user can identify the active organization.
- [ ] Navigation reflects the user's permissions.
- [ ] Business modules use consistent list, form, and detail patterns.
- [ ] Important documents show their status and next permitted actions.
- [ ] Users can navigate between source and related documents.
- [ ] Loading, empty, no-results, validation, and error states are understandable.

### Procurement and inventory

- [ ] A purchase order can have multiple goods receipts.
- [ ] Partial receipt and outstanding quantities are visible.
- [ ] Posting a receipt changes stock through a traceable movement.
- [ ] Product stock can be inspected by warehouse.
- [ ] On-hand, reserved, and available quantities are distinct.
- [ ] Stock movement details identify the source document.

### Manufacturing

- [ ] A work order identifies its BOM revision.
- [ ] Required materials and shortages are visible.
- [ ] Material issue/consumption is traceable.
- [ ] Scrap and actual output can be recorded.
- [ ] Finished-goods output is reflected in inventory.

### Sales and finance

- [ ] A sales order can be partially delivered.
- [ ] Delivered and outstanding quantities are visible.
- [ ] An invoice references eligible source quantities.
- [ ] Customer receipts can be allocated to invoices.
- [ ] Supplier bills and payments can be traced to procurement records.
- [ ] Posted journal entries are balanced and immutable.
- [ ] Financial reports use posted accounting records.

### Portfolio demonstration

- [ ] The demo company has coherent fictional data.
- [ ] Each core role has an appropriate access profile.
- [ ] The complete purchase-to-production-to-sales journey can be demonstrated.
- [ ] A reviewer can trace a finished product back to the work order and materials.
- [ ] A reviewer can trace an invoice/payment into finance records.
- [ ] The README explains how to run the product and access the demo.

---

## 17. Relationship to Future Documents

The next documents should expand this blueprint without duplicating it. None of the documents in the table below exist yet; create them when the corresponding work is specified. The current technical baseline is `docs/technical-arch-v1.1.md`, which covers the first row's responsibility.

| Planned document            | Responsibility                                                             |
| --------------------------- | -------------------------------------------------------------------------- |
| `technical-architecture.md` | Approved monolithic application structure and technical boundaries         |
| `database-blueprint.md`     | Conceptual entities, table groups, fields, relations, and data constraints |
| `api-conventions.md`        | REST URL, request/response, validation, pagination, and error conventions  |
| `ui-design-system.md`       | Customized shadcn theme, tokens, components, patterns, and usage rules     |
| `development-workflow.md`   | Repository conventions, scripts, branches, testing, and definition of done |
| `modules/<module>-spec.md`  | Detailed requirements for a scheduled business module                      |

### 17.1 Change control

If a product decision changes navigation, user journeys, document relationships, or the first-release experience, update this blueprint. If it changes functional behavior or acceptance criteria, update `product-specs.md` as well.

---

## 18. Final Product Blueprint Statement

ForgeERP should feel like one connected manufacturing business platform, not a collection of unrelated admin panels.

A user should be able to move naturally from customer demand to sales order, from material shortage to procurement, from purchased material to warehouse stock, from stock to production, from production output to delivery, and from delivery to invoice and payment. Each step should leave an understandable business record and a visible trail to the records that came before and after it.

The first release succeeds when this core business cycle is coherent, usable, and trustworthy. Additional modules and advanced capabilities should build on that foundation rather than distract from it.
