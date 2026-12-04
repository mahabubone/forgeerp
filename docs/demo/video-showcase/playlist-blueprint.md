# Playlist Blueprint — ForgeERP Client Showcase

> Client-facing only. No deployment or internal-operations episodes.

## 1. Order and dependencies

| # | ID | Title | Target | Depends on | Client question answered |
| - | -- | ----- | ------ | ---------- | ------------------------ |
| 0 | EP-00 | Welcome to ForgeERP | 2–3 min | — | What will I learn? |
| 1 | EP-01 | Getting started in your tenant | 6–8 min | EP-00 | How do I sign in and find things? |
| 2 | EP-02 | Set up your catalog | 8–10 min | EP-01 | How do I define what I sell/buy? |
| 3 | EP-03 | Manage customers and suppliers | 8–10 min | EP-02 | How do I manage partners? |
| 4 | EP-04 | Warehouses, stock, and reservations | 10–12 min | EP-02, EP-03 | Where is my stock and what is available? |
| 5 | EP-05 | Procurement: request to bill | 12–15 min | EP-04 | How do I buy and receive goods? |
| 6 | EP-06 | Manufacturing: BOM to output | 10–12 min | EP-02, EP-04 | How do I make finished goods? |
| 7 | EP-07 | Sales: quote to delivery | 12–15 min | EP-03, EP-04 | How do I fulfill a customer order? |
| 8 | EP-08 | Finance: invoice, receipt, reports | 12–15 min | EP-05, EP-07 | How does it hit the books? |
| 9 | EP-09 | Dashboards, notifications, audit | 10–12 min | EP-08 | How do I monitor and trace work? |
| 10 | EP-10 | Extended workspaces | 12–15 min | EP-09 | What else can my team use? |

Total: approximately **1 h 50 min**.

## 2. Publication order

Publish in numeric order. Do not publish EP-08 before EP-05 and EP-07 are public, because it references their documents. EP-09 and EP-10 depend on EP-08 for their examples.

## 3. Screens used per episode

| Episode | Screens from `../screens.md` |
| ------- | ---------------------------- |
| EP-00 | Login, Overview |
| EP-01 | Login, Overview, Email Settings (read-only persona) |
| EP-02 | Products, Categories (screens 03) |
| EP-03 | Customers, Suppliers (screens 04–05) |
| EP-04 | Stock Overview, Reservations (screens 06–07) |
| EP-05 | Purchase Orders, Goods Receipts, Supplier Bills (screens 08–10) |
| EP-06 | BOMs, Work Orders (screens 11–12) |
| EP-07 | Sales Orders, Deliveries (screens 13–14) |
| EP-08 | Invoices & Payments, Journals, Finance Reports, Cash Flow (screens 15–18) |
| EP-09 | Notifications, Audit History (screens 24–25) |
| EP-10 | Customer 360, Employees, Fixed Assets, Consolidation, Statutory Drafts (screens 19–23) |

## 4. Episode shape

Every episode opens with:
- 10-second title card with episode number.
- One-sentence “what you need first.”
- 5–10 second view of the starting screen.

Every episode ends with:
- Recap of the client outcome.
- Caveat card from [`templates/caveat-card.md`](./templates/caveat-card.md).
- Link/annotation pointing to the next episode.

## 5. Excluded from the playlist

- Cloud VM setup, install, migrate, seed, env vars, TLS, domains.
- Backups, scheduled jobs, CI, email provider configuration.
- Internal security hardening, secrets, audit retention configuration.
- Any terminal or infrastructure screen.

These are documented only in [`hosted-demo-tenant.md`](./hosted-demo-tenant.md) for internal preparation.
