# Core Workflows and Evidence

Every journey is verified at API, integration and E2E level. The canonical full-journey test is `apps/api/test/e2e/portfolio-demo-journey.e2e.spec.ts` (procure → receive → manufacture → sell → invoice → simulated payment → trial balance / dashboard / audit).

## A. Procure and receive

| Step | UI route | API endpoint | Persistence / evidence |
|---|---|---|---|
| Create & approve PO | `/procurement/purchase-orders` | `POST /purchase-orders`, `/submit`, `/approve`, `/mark-sent` | `purchase_orders(_lines)`, `document_sequences`, `audit_logs` |
| Post goods receipt | `/procurement/goods-receipts` | `POST /goods-receipts`, `/:id/post` | Locks PO lines, `StockService.applyInboundTx` (`purchase_receipt`), updates `stock_balances.onHand` / weighted-average cost, inserts `stock_movements` with `source_reference = GRN number` |
| Inspect | `/inventory/stock`, `/inventory/movements`, `/audit` | `GET /stock`, `/stock-movements`, `/audit` | Reconciles balance to movement history and audit entries |

**Negative cases:** over-receipt, rejected quantity without stock effect, repeated/invalid operations, cross-tenant access (`procurement.int.spec.ts`, `procurement.api.spec.ts`).

## B. Manufacture

| Step | UI route | API endpoint | Persistence / evidence |
|---|---|---|---|
| Active BOM | `/manufacturing/boms` | `POST /boms`, `/:id/activate` | One active revision per product; immutable components |
| Create & release WO | `/manufacturing/work-orders` | `POST /work-orders`, `/:id/release`, `/:id/start` | Expands `bom_components` into `work_order_requirements` (scrap-aware); checks availability unless shortages acknowledged; emits `material_shortage` notification |
| Issue & consume | `/manufacturing/material-issues` | `POST /work-orders/:id/material-issues`, `/:id/consumption` | `StockService.applyOutboundTx` (`production_issue`), `material_issue_lines` with unit cost, consumed/scrap quantities |
| Record output | `/manufacturing/outputs` | `POST /work-orders/:id/outputs` | `applyInboundTx` (`production_receipt`) with material cost ÷ planned quantity as capitalized unit cost; WO status `PARTIALLY_COMPLETED` → `COMPLETED` |

**Negative cases:** release on shortage without acknowledgement, output beyond planned quantity, negative/zero quantities (`manufacturing.int.spec.ts`).

## C. Sell, deliver, invoice and collect

| Step | UI route | API endpoint | Persistence / evidence |
|---|---|---|---|
| Confirm SO | `/sales/orders` | `POST /sales-orders`, `/submit`, `/approve`, `/confirm` | Locks `stock_balances FOR UPDATE`; inserts `reservations` with idempotency `sales_order:<id>:<lineId>`; increments `reserved` |
| Deliver | `/sales/deliveries` | `POST /deliveries`, `/:id/post` | Consumes reservation, `sales_issue` movement, updates `sales_order_lines.deliveredQuantity` and fulfillment status |
| Invoice | `/finance/documents` | `POST /sales-invoices`, `/:id/post` | Requires POSTED delivery; exact decimal total + currency + FX base total; creates and posts balanced `AR`/`Revenue` journal |
| Simulated collection | `/integrations` | `POST /integrations/payment-requests`, `/callbacks`, `/requests/:id/confirm` | Signed HMAC callback; idempotent settlement creates POSTED `customer_receipts`, `receipt_allocations` and balanced `Cash`/`AR` journal with `source_type = 'mock_payment_request'` |
| Manual receipt (preserved) | `/finance/documents` | `POST /customer-receipts`, `/:id/post` | Existing manual payment path remains unchanged |

**Negative cases:** oversell, over-delivery, invoice without posted delivery, amount/currency mismatch, invalid signature, unknown provider reference, duplicate callback, concurrent duplicate callbacks (`sales.int.spec.ts`, `finance.int.spec.ts`, `integrations.int.spec.ts`, `integrations.api.spec.ts`).

## D. Inspect the result

- `/inventory/movements` — source-linked movements reconciled to `stock_balances`.
- `/finance/reports` — general ledger, trial balance, profit & loss, balance sheet, cash flow, inventory valuation derived from posted journal lines.
- `/audit` — append-only `audit_logs` with entity/type filters and CSV export.
- `/` — dashboard KPIs from tenant-scoped Drizzle aggregates; each KPI card links to its source list/report and labels the active organization with its base currency.
