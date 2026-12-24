# ForgeERP — Demo Deployment & Presentation Guide

> **Audience:** engineers setting up a demo, presenters, and demo-booking staff.  
> **Scope:** local/pilot demo only. Production deployment and production secrets remain out of scope.  
> **Screens:** [`screens.md`](./screens.md) — one representative screen per module, captured from seeded data.

---

## 1. What this demo shows

ForgeERP covers the complete order-to-cash and procure-to-pay cycle in one multi-tenant application: organization/access, catalog, partners, inventory, procurement, manufacturing, sales, finance, reporting, notifications, audit, and compliance working papers.

The seeded organization is **Northstar Furniture Works** (currency BDT, timezone Asia/Dhaka). Demo data includes products, warehouses, customers, suppliers, purchase orders, work orders, sales orders, posted invoices (including one open posted invoice for simulated payment), and journal entries.

### Portfolio showcase routes

For a public-facing review, open the SPA root and use the new routes:

| Route | Purpose |
|---|---|
| `/` | Public landing page for anonymous visitors; Overview once signed in |
| `/features` | Module and business-workflow overview |
| `/architecture` | Architecture, request path and integrity rules |
| `/demo` | Start an isolated, time-limited demo workspace or switch role presets |
| `/integrations` | Integration Lab (requires `finance.view`; controls require `finance.post`) |

`POST /api/v1/demo/start` provisions a fresh seeded Northstar workspace with no shared password. Each demo session expires (default 60 minutes), respects global (`DEMO_MAX_ACTIVE_SESSIONS`) and per-IP (`DEMO_MAX_ACTIVE_PER_IP`) caps, and tears down its workspace when ended (`POST /api/v1/demo/end`) or expired. Active sessions see a persistent “Portfolio demo — fictional data…” banner; the Integration Lab shows “SIMULATED PAYMENT — NO REAL MONEY MOVES”.

### Cloud free-tier demo profile

For the public free-tier deployment (Render API + Neon PostgreSQL + Netlify SPA + ESS simulators + Brevo SMTP), follow [`../portfolio/cloud-deployment.md`](../portfolio/cloud-deployment.md). In that mode:

- each visitor still uses `/demo` to provision an isolated time-limited workspace;
- payment uses the external **PayStation simulator** hosted checkout (`PAYMENT_PROVIDER=paystation_sim`);
- receipt SMS uses the external **GotiSMS simulator** (`SMS_PROVIDER=gotisms_sim`);
- **Brevo SMTP** is configured only through deployment secrets; `@demo.invalid` recipients remain simulated and never receive real email;
- local `pnpm dev` keeps the in-process mock payment flow and Mailpit unless env overrides are set.

## 2. Demo deployment (local machine)

Prerequisites: Node.js 24+, pnpm 12+, Docker.

```bash
cp .env.example .env          # local demo may keep change-me; staging must replace it
docker compose up -d postgres redis mailpit
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm dev                       # API :3000, web :5173
```

In a second terminal, start background jobs if you want to show scheduled reports or session cleanup:

```bash
pnpm worker
```

Verify:

```bash
curl -sS http://localhost:3000/api/v1/health
# {"status":"ok","database":"ok",...}
```

Open `http://localhost:5173`. Swagger is at `http://localhost:3000/api/docs`.

### Logins

| Account | Password | Use for |
| ------- | -------- | ------- |
| `admin@forgerp.local` | `change-me` (local demo only) | Full access — recommended for presentations |
| `warehouse@forgerp.local` | `change-me` | Inventory/receiving persona; no finance access |
| `viewer@forgerp.local` | `change-me` | Read-only persona — shows permission enforcement |

**Never use `change-me` outside local demo.** Staging requires a real bootstrap password; see [`../operations/staging-guide.md`](../operations/staging-guide.md).

### Clean reset before a booked demo

For interactive presentations, the safest reset is to use the isolated workspace flow at `/demo`: each visitor receives a fresh workspace and can end it from the demo page. Expired workspaces are cleaned up by the worker.

`pnpm db:seed` is idempotent but does not remove changes made to the development organization during a local-account session. For a clean local slate:

```bash
# recommended: start the worker so expired demo workspaces are cleaned up
pnpm worker
```

To fully reset the local development database (destructive; local only), recreate the Compose volume/container and re-run migrate + seed:

```bash
docker compose down postgres
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
```

Do this **before** the booking, not during it. Backups and restore steps are in [`../operations/backup-restore.md`](../operations/backup-restore.md).

## 3. Demo scripts by audience

### 5-minute executive demo

1. Sign in as admin — **Overview**: sales value, inventory valuation, open orders (≈30 s).
2. **Sales Orders** → open one order: status, customer, lines (≈60 s).
3. **Invoices & Payments** → show posted invoice and Print / PDF (≈60 s).
4. **Audit History** → filter by the invoice entity; show actor + source document (≈60 s).
5. Close with limitations slide (below).

### 10-minute operations demo

1. **Products** — product catalog and units.
2. **Stock Overview** — on-hand / incoming / reserved / available columns.
3. **Purchase Orders** → **Goods Receipts** — procurement to stock receipt.
4. **Bills of Materials** → **Work Orders** — production execution.
5. **Sales Orders** → **Deliveries** → **Invoices & Payments** — fulfillment to billing.
6. **Reports** → trial balance / P&L — accounting effect of the same documents.

### 15-minute end-to-end story

Follow the 10-minute flow, then add:

- **Journals**: show double-entry lines behind posted documents.
- **Cash Flow** and **Finance Reports**: review period totals.
- **Customer 360**: contact + activity context.
- **Notifications** and **Email Settings**: event-driven operations.

The full acceptance checklist is in [`../operations/acceptance-walkthrough.md`](../operations/acceptance-walkthrough.md).

## 4. For demo-booking staff

### 30-second pitch

> ForgeERP is a manufacturing-first ERP in one application: sales, purchasing, inventory, production, finance, and audit trail. We can follow one order from quotation through production and delivery to invoice and posted journal — with permissions and multi-currency handled throughout.

### Discovery questions and which screens to open

| If the visitor asks about… | Open these screens |
| -------------------------- | ------------------ |
| Sales / customers | Overview → Sales Orders → Deliveries → Invoices & Payments |
| Purchasing / suppliers | Purchase Orders → Goods Receipts → Supplier Bills |
| Inventory / warehouses | Stock Overview → Stock Movements → Reservations |
| Production | Products → BOMs → Work Orders → Material Issues |
| Finance / reporting | Chart of Accounts → Journals → Reports → Cash Flow |
| Access / security | Settings → Users / Roles, then sign in as `viewer@forgerp.local` |
| Audit / compliance | Audit History → Statutory Drafts |

### Timing rule

Book **30 minutes**: 5 minutes setup/intro, 15 minutes workflow, 5 minutes questions, 5 minutes limitations and next steps. Do not promise a custom demo during the call — capture the request instead.

## 5. What to say honestly (limitations)

State these every time; do not imply more:

- Statutory filings are **draft working papers only**. Review and evidence are internal; no filing is submitted and no statutory compliance is claimed.
- Bank feeds, cash pooling, advanced treasury, and payroll are deferred. Manual statement import and consolidation are available.
- Sales invoices and receipts in a foreign currency must remain unallocated; second-currency allocation is rejected deliberately.
- Printing uses the browser print/save-as-PDF flow; there is no server-generated PDF archive.
- `viewer@forgerp.local` demonstrates real read-only enforcement — writes are rejected by the backend, not just hidden in the UI.

## 6. Refreshing the screen pack

The screenshots in [`screens.md`](./screens.md) were captured at 1440×900 with the admin account and seeded data. To regenerate them after UI changes:

```bash
# API on :3000 and web on :5173 must already be running
pnpm demo:screens
```

The helper lives at `apps/web/scripts/capture-demo-screens.ts`.

## 7. Related documents

- [`screens.md`](./screens.md) — annotated screen index with images.
- [`video-showcase-proposal.md`](./video-showcase-proposal.md) — approved client-facing playlist proposal.
- [`video-showcase/README.md`](./video-showcase/README.md) — production recording guide, runbooks, and tracker.
- [`../product-blueprint.md`](../product-blueprint.md) — navigation and user journeys.
- [`../operations/staging-guide.md`](../operations/staging-guide.md) — staging environment setup.
- [`../operations/acceptance-walkthrough.md`](../operations/acceptance-walkthrough.md) — acceptance scenarios.
