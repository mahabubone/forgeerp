/** Verified portfolio facts. Keep aligned with docs/portfolio/audit-report.md. */

export const REPO_URL = 'https://github.com/mahabubone/forgeerp';
export const BASELINE_COMMIT = '6f7ac4e686a07acbd79e049339edfe227b56438f';
export const VERIFIED_DATE = '2026-12-24';

export const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Procure',
    detail: 'Approve a purchase order and post a goods receipt into the raw-material warehouse.',
    evidence: 'purchase_orders → goods_receipts → stock_movements',
  },
  {
    step: '02',
    title: 'Produce',
    detail: 'Expand an active BOM into work-order requirements, issue materials and record finished output.',
    evidence: 'boms → work_orders → material_issues → production_outputs',
  },
  {
    step: '03',
    title: 'Sell',
    detail: 'Confirm a sales order to reserve stock, deliver against the reservation and post an invoice.',
    evidence: 'sales_orders → reservations → deliveries → sales_invoices',
  },
  {
    step: '04',
    title: 'Collect',
    detail: 'Receive a simulated provider confirmation that settles the invoice exactly once.',
    evidence: 'payment_requests → customer_receipts → journals',
  },
  {
    step: '05',
    title: 'Inspect',
    detail: 'Trace every balance to stock movements, posted journals, trial balance and append-only audit history.',
    evidence: 'stock_balances → journals → trial_balance → audit_logs',
  },
] as const;

export const MODULES = [
  {
    name: 'Organization & Access',
    summary: 'Multi-tenant memberships, 47 RBAC permissions, 10 starter roles, MFA, session control and CSRF.',
    route: '/settings/users',
  },
  {
    name: 'Catalog & Partners',
    summary: 'Exact-decimal prices, unit conversions, product tracking rules, customers and suppliers.',
    route: '/catalog/products',
  },
  {
    name: 'Inventory',
    summary: 'On-hand, reserved and available stock, movements ledger, transfers, adjustments, counts and reservations.',
    route: '/inventory/stock',
  },
  {
    name: 'Procurement',
    summary: 'Requisitions, purchase orders, goods receipts, goods issues, supplier bills and returns.',
    route: '/procurement/purchase-orders',
  },
  {
    name: 'Manufacturing',
    summary: 'Versioned active BOMs, work orders, material issues, scrap/consumption, output and material costing.',
    route: '/manufacturing/work-orders',
  },
  {
    name: 'Sales',
    summary: 'Quotations, orders with stock reservation, deliveries, customer returns and credit notes.',
    route: '/sales/orders',
  },
  {
    name: 'Finance',
    summary: 'Chart of accounts, balanced immutable journals, invoices, receipts, payables, FX, cash flow and reports.',
    route: '/finance/reports',
  },
  {
    name: 'Platform & Reporting',
    summary: 'Dashboard KPIs, CSV/PDF export, notifications, append-only audit logs, email delivery and backups.',
    route: '/audit',
  },
] as const;

export const TECH_STACK = [
  { group: 'Backend', items: 'NestJS 11 · TypeScript · REST /api/v1 · Swagger' },
  { group: 'Frontend', items: 'React 19 · Vite 7 · TanStack Router / Query / Table / Form' },
  { group: 'Data', items: 'PostgreSQL 16 · Drizzle ORM · 33 reviewed SQL migrations' },
  { group: 'UI', items: 'Tailwind CSS 3 · Shared shadcn-style design tokens in packages/ui' },
  { group: 'Jobs & Mail', items: 'Redis + BullMQ worker · Nodemailer (simulated in demo)' },
  { group: 'Workspace', items: 'pnpm 12 · Turborepo · Vitest · Playwright' },
] as const;

export const INTEGRITY_RULES = [
  'Money and quantities stored as PostgreSQL numeric(18, 6); calculations use scaled BigInt helpers, never JS floats.',
  'Currency persisted with every monetary value; FX uses explicit dated exchange rates.',
  'Posted journals are balanced and immutable; corrections use documented reversal entries.',
  'Stock changes are traceable through stock_movements, with row locks protecting reservations and deductions.',
  'Document states are explicit; idempotency keys and unique constraints prevent duplicate financial effects.',
  'Organization derived from the authenticated session; API enforces tenant and role boundaries.',
] as const;

export const DEMO_ROLES = [
  { id: 'executive', label: 'Executive / Viewer', access: 'Dashboards, reports and documents (read-only)' },
  { id: 'warehouse', label: 'Warehouse', access: 'Inspect stock and perform allowed inventory movements' },
  { id: 'production', label: 'Production', access: 'Inspect BOMs/work orders and execute production steps' },
  { id: 'sales', label: 'Sales', access: 'Create sales documents and simulate invoice payment' },
  { id: 'admin', label: 'Demo Administrator', access: 'Integration Lab and demo scenarios; no org or user admin' },
] as const;
