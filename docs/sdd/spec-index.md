# ForgeERP Feature Specification Index

> Central index of detailed feature specifications. Portfolio-program specs INTEG-001 and DEMO-001 are verified alongside the P0 and post-P0 slices. Sprints 1–8 and the P0 gap-closure specs (INV-006, CONFIG-001, FIN-007, REP-002) are **Verified**. Post-P0 specs: ORG-002, SALES-006, PROC-005, FIN-008 are **Verified** (P1/P2/P3). Remaining-work specs: DOC-001, FIN-009, CRM-001, HRM-001, AST-001, FIN-010, TRE-002, STAT-001 are **Verified** (R1–R4, R6a, R6b, R5 draft-only); TRE-001 is deferred.

## How to use this index

- Create a feature specification when a meaningful feature is ready to be clarified for implementation.
- Store it under the relevant business module directory.
- Use the stable feature ID in the filename and in implementation tasks.
- Update this index when a spec is created, approved, deferred, superseded, or verified.
- A spec becomes `Approved` only after the user explicitly confirms it. Implementation consent is recorded per sprint in [`sprint-plan.md`](./sprint-plan.md); consent for one sprint does not authorize the next.
- Do not list every small implementation task here; this index tracks feature-level specifications.

## Status definitions

| Status      | Meaning                                                |
| ----------- | ------------------------------------------------------ |
| Planned     | Identified as a likely specification, but not drafted. |
| Draft       | Specification is being written.                        |
| In Review   | Ready for review.                                      |
| Approved    | Ready for implementation.                              |
| In Progress | Implementation is underway.                            |
| Implemented | Code is complete; verification remains.                |
| Verified    | Acceptance criteria and required tests passed.         |
| Deferred    | Intentionally postponed.                               |
| Superseded  | Replaced by a newer specification.                     |

## Platform and access

| ID       | Feature                                 | Status  | Specification |
| -------- | --------------------------------------- | ------- | ------------- |
| ORG-001  | Create and configure organization       | Verified    | [`ORG-001-organization-context.md`](./specs/org/ORG-001-organization-context.md) |
| ORG-002  | Branches and branch scoping             | Verified       | [`ORG-002-branches.md`](./specs/org/ORG-002-branches.md) |
| AUTH-001 | User login and session management       | Verified    | [`AUTH-001-login-and-session.md`](./specs/auth/AUTH-001-login-and-session.md) |
| AUTH-002 | Organization membership and invitations | Verified    | [`AUTH-002-organization-membership.md`](./specs/auth/AUTH-002-organization-membership.md) |
| AUTH-003 | Roles and permissions                   | Verified    | [`AUTH-003-roles-and-permissions.md`](./specs/auth/AUTH-003-roles-and-permissions.md) |

## Catalog and business partners

| ID      | Feature                                   | Status  | Specification |
| ------- | ----------------------------------------- | ------- | ------------- |
| CAT-001 | Product categories and product management | Verified    | [`CAT-001-products.md`](./specs/cat/CAT-001-products.md) |
| CAT-002 | Units of measure and conversions          | Verified    | [`CAT-002-units-of-measure.md`](./specs/cat/CAT-002-units-of-measure.md) |
| CAT-003 | Product tracking and replenishment settings | Verified    | [`CAT-003-product-tracking.md`](./specs/cat/CAT-003-product-tracking.md) |
| BP-001  | Customer management                       | Verified    | [`BP-001-customers.md`](./specs/bp/BP-001-customers.md) |
| BP-002  | Supplier management                       | Verified    | [`BP-002-suppliers.md`](./specs/bp/BP-002-suppliers.md) |

## Inventory and warehouse

| ID      | Feature                              | Status  | Specification |
| ------- | ------------------------------------ | ------- | ------------- |
| INV-001 | Warehouse and storage-location setup | Verified  | [`INV-001-warehouses-and-locations.md`](./specs/inv/INV-001-warehouses-and-locations.md) |
| INV-002 | Stock balance and movement history   | Verified  | [`INV-002-stock-balances-and-movements.md`](./specs/inv/INV-002-stock-balances-and-movements.md) |
| INV-003 | Goods receipt                        | Verified  | [`INV-003-goods-receipt.md`](./specs/inv/INV-003-goods-receipt.md) |
| INV-004 | Goods issue                          | Verified  | [`INV-004-goods-issue.md`](./specs/inv/INV-004-goods-issue.md) |
| INV-005 | Stock reservation and release        | Verified  | [`INV-005-reservations.md`](./specs/inv/INV-005-reservations.md) |
| INV-006 | Transfers, adjustments, stock counts | Verified | [`INV-006-transfers-adjustments-counts.md`](./specs/inv/INV-006-transfers-adjustments-counts.md) |

## Procurement

| ID       | Feature                              | Status  | Specification |
| -------- | ------------------------------------ | ------- | ------------- |
| PROC-001 | Purchase requisition                 | Verified  | [`PROC-001-purchase-requisition.md`](./specs/proc/PROC-001-purchase-requisition.md) |
| PROC-002 | Purchase order lifecycle             | Verified  | [`PROC-002-purchase-orders.md`](./specs/proc/PROC-002-purchase-orders.md) |
| PROC-003 | Receive goods against purchase order | Verified  | [`PROC-003-receive-against-po.md`](./specs/proc/PROC-003-receive-against-po.md) |
| PROC-004 | Supplier invoice and matching        | Verified  | [`PROC-004-supplier-bills.md`](./specs/proc/PROC-004-supplier-bills.md) |
| PROC-005 | Supplier returns                     | Verified     | [`PROC-005-supplier-returns.md`](./specs/proc/PROC-005-supplier-returns.md) |

## Manufacturing

| ID      | Feature                          | Status  | Specification |
| ------- | -------------------------------- | ------- | ------------- |
| MFG-001 | Bill of Materials management     | Verified  | [`MFG-001-bill-of-materials.md`](./specs/mfg/MFG-001-bill-of-materials.md) |
| MFG-002 | Work order creation and release  | Verified  | [`MFG-002-work-orders.md`](./specs/mfg/MFG-002-work-orders.md) |
| MFG-003 | Material issue and consumption   | Verified  | [`MFG-003-material-issue-consumption.md`](./specs/mfg/MFG-003-material-issue-consumption.md) |
| MFG-004 | Production output and completion | Verified  | [`MFG-004-production-output.md`](./specs/mfg/MFG-004-production-output.md) |

## Sales

| ID        | Feature                            | Status  | Specification |
| --------- | ---------------------------------- | ------- | ------------- |
| SALES-001 | Quotation management               | Verified  | [`SALES-001-quotations.md`](./specs/sales/SALES-001-quotations.md) |
| SALES-002 | Sales order lifecycle              | Verified  | [`SALES-002-sales-orders.md`](./specs/sales/SALES-002-sales-orders.md) |
| SALES-003 | Stock reservation for sales orders | Verified  | [`SALES-003-sales-reservations.md`](./specs/sales/SALES-003-sales-reservations.md) |
| SALES-004 | Delivery and fulfillment           | Verified  | [`SALES-004-deliveries.md`](./specs/sales/SALES-004-deliveries.md) |
| SALES-005 | Sales invoice and customer receipt | Verified  | [`SALES-005-invoices-receipts.md`](./specs/sales/SALES-005-invoices-receipts.md) |
| SALES-006 | Customer returns and credit notes  | Verified     | [`SALES-006-customer-returns-credit-notes.md`](./specs/sales/SALES-006-customer-returns-credit-notes.md) |

## Finance and reporting

| ID      | Feature                                  | Status  | Specification |
| ------- | ---------------------------------------- | ------- | ------------- |
| FIN-001 | Chart of Accounts                        | Verified  | [`FIN-001-chart-of-accounts.md`](./specs/fin/FIN-001-chart-of-accounts.md) |
| FIN-002 | Journal entry and posting                | Verified  | [`FIN-002-journal-posting.md`](./specs/fin/FIN-002-journal-posting.md) |
| FIN-003 | Accounts receivable and customer payment | Verified  | [`FIN-003-receivables.md`](./specs/fin/FIN-003-receivables.md) |
| FIN-004 | Accounts payable and supplier payment    | Verified  | [`FIN-004-payables.md`](./specs/fin/FIN-004-payables.md) |
| FIN-005 | General Ledger and Trial Balance         | Verified  | [`FIN-005-ledger-trial-balance.md`](./specs/fin/FIN-005-ledger-trial-balance.md) |
| FIN-006 | Profit and Loss and Balance Sheet        | Verified  | [`FIN-006-financial-statements.md`](./specs/fin/FIN-006-financial-statements.md) |
| FIN-007 | Cash and bank accounts                   | Verified | [`FIN-007-cash-bank-accounts.md`](./specs/fin/FIN-007-cash-bank-accounts.md) |
| FIN-008 | Cash flow and bank reconciliation        | Verified    | [`FIN-008-cash-flow-reconciliation.md`](./specs/fin/FIN-008-cash-flow-reconciliation.md) |
| FIN-010 | Manual bank statement import             | Verified    | [`FIN-010-bank-statement-import.md`](./specs/fin/FIN-010-bank-statement-import.md) |
| REP-001 | Operational dashboards and reports       | Verified  | [`REP-001-dashboards-reports.md`](./specs/rep/REP-001-dashboards-reports.md) |
| REP-002 | Incoming, notifications, activity, print | Verified | [`REP-002-incoming-notifications-activity-print.md`](./specs/rep/REP-002-incoming-notifications-activity-print.md) |

## Platform capabilities

| ID        | Feature                                      | Status  | Specification |
| --------- | -------------------------------------------- | ------- | ------------- |
| AUDIT-001 | Audit history for important business actions | Verified  | [`AUDIT-001-activity-history.md`](./specs/audit/AUDIT-001-activity-history.md) |
| CONFIG-001 | Business configuration (terms, tax, numbering) | Verified | [`CONFIG-001-business-configuration.md`](./specs/org/CONFIG-001-business-configuration.md) |
| NOTIF-001 | In-app notifications                         | Verified  | [`NOTIF-001-in-app-notifications.md`](./specs/notif/NOTIF-001-in-app-notifications.md) |

## Remaining post-P0 (verified)

| ID       | Feature                              | Status   | Specification |
| -------- | ------------------------------------ | -------- | ------------- |
| DOC-001  | Document print and PDF output        | Verified    | [`DOC-001-document-print-pdf.md`](./specs/rep/DOC-001-document-print-pdf.md) |
| FIN-009  | Multi-currency                       | Verified    | [`FIN-009-multi-currency.md`](./specs/fin/FIN-009-multi-currency.md) |
| CRM-001  | Customer 360 (contacts, activity)    | Verified    | [`CRM-001-customer-360.md`](./specs/crm/CRM-001-customer-360.md) |
| HRM-001  | Employee records (lite)              | Verified    | [`HRM-001-employees.md`](./specs/hrm/HRM-001-employees.md) |
| AST-001  | Fixed assets (lite)                  | Verified    | [`AST-001-fixed-assets.md`](./specs/ast/AST-001-fixed-assets.md) |
| STAT-001 | Statutory filings (gated)            | Verified | [`STAT-001-statutory-filings.md`](./specs/stat/STAT-001-statutory-filings.md) |
| TRE-001  | Bank feeds/cash pooling/treasury     | Deferred | [`TRE-001-bank-feeds-consolidation.md`](./specs/tre/TRE-001-bank-feeds-consolidation.md) |
| TRE-002  | Multi-entity consolidation (lite)    | Verified    | [`TRE-002-consolidation.md`](./specs/tre/TRE-002-consolidation.md) |

## Background jobs

| ID | Feature | Status | Specification |
| -- | ------- | ------ | ------------- |
| ASYNC-001 | Redis/BullMQ background jobs (A1) | Verified | [`ASYNC-001-background-jobs.md`](./specs/platform/ASYNC-001-background-jobs.md) |

## Operational readiness (verified)

| ID       | Feature                              | Status | Specification |
| -------- | ------------------------------------ | ------ | ------------- |
| AUTH-004 | Password lifecycle and recovery      | Verified  | [`AUTH-004-password-lifecycle.md`](./specs/auth/AUTH-004-password-lifecycle.md) |
| AUTH-005 | Account onboarding and profile       | Verified  | [`AUTH-005-account-onboarding-and-profile.md`](./specs/auth/AUTH-005-account-onboarding-and-profile.md) |
| AUTH-006 | Login hardening and session control  | Verified  | [`AUTH-006-login-hardening-and-session-control.md`](./specs/auth/AUTH-006-login-hardening-and-session-control.md) |
| AUTH-007 | Multi-factor authentication          | Verified  | [`AUTH-007-multi-factor-authentication.md`](./specs/auth/AUTH-007-multi-factor-authentication.md) |
| NOTIF-002 | Email delivery                      | Verified  | [`NOTIF-002-email-delivery.md`](./specs/notif/NOTIF-002-email-delivery.md) |
| NOTIF-003 | Scheduled reports                   | Verified  | [`NOTIF-003-scheduled-reports.md`](./specs/notif/NOTIF-003-scheduled-reports.md) |
| DOC-002  | PDF document export                  | Verified  | [`DOC-002-pdf-document-export.md`](./specs/rep/DOC-002-pdf-document-export.md) |
| AUDIT-002 | Audit retention and immutability    | Verified  | [`AUDIT-002-retention-and-immutability.md`](./specs/audit/AUDIT-002-retention-and-immutability.md) |
| OPS-001  | Observability and structured logging | Verified | [`OPS-001-observability.md`](./specs/platform/OPS-001-observability.md) |
| OPS-002  | Configuration and secrets validation | Verified | [`OPS-002-configuration-and-secrets.md`](./specs/platform/OPS-002-configuration-and-secrets.md) |
| FILE-001 | File attachments and uploads        | Verified  | [`FILE-001-file-attachments.md`](./specs/platform/FILE-001-file-attachments.md) |
| OPS-003  | Backup automation and restore drill | Verified  | [`OPS-003-backup-automation.md`](./specs/ops/OPS-003-backup-automation.md) |
| OPS-004  | Performance measurement              | Verified  | [`OPS-004-performance-measurement.md`](./specs/ops/OPS-004-performance-measurement.md) |
| PRIV-001 | Personal data lifecycle              | Verified  | [`PRIV-001-personal-data-lifecycle.md`](./specs/privacy/PRIV-001-personal-data-lifecycle.md) |

## Partials closure (verified)

| ID       | Feature                              | Status | Specification |
| -------- | ------------------------------------ | ------ | ------------- |
| AUTH-008 | Login transport hardening            | Verified  | [`AUTH-008-transport-hardening.md`](./specs/auth/AUTH-008-transport-hardening.md) |
| AUTH-009 | Email address verification           | Verified  | [`AUTH-009-email-address-verification.md`](./specs/auth/AUTH-009-email-address-verification.md) |
| OPS-005  | Automated backup scheduling          | Verified  | [`OPS-005-backup-scheduling.md`](./specs/ops/OPS-005-backup-scheduling.md) |
| OPS-006  | CI performance gate                  | Verified  | [`OPS-006-ci-performance-gate.md`](./specs/ops/OPS-006-ci-performance-gate.md) |
| NOTIF-004 | Production email provider           | Verified  | [`NOTIF-004-production-email-provider.md`](./specs/notif/NOTIF-004-production-email-provider.md) |

## Next slices (verified)

| ID       | Feature                                  | Status | Specification |
| -------- | ---------------------------------------- | ------ | ------------- |
| AUTH-010 | Email verification browser flow          | Verified  | [`AUTH-010-email-verification-browser-flow.md`](./specs/auth/AUTH-010-email-verification-browser-flow.md) |
| NOTIF-005 | Generic SMTP production validation       | Verified  | [`NOTIF-005-generic-smtp-validation.md`](./specs/notif/NOTIF-005-generic-smtp-validation.md) |
| STAT-002 | Statutory draft review and evidence      | Verified  | [`STAT-002-statutory-draft-review-and-evidence.md`](./specs/stat/STAT-002-statutory-draft-review-and-evidence.md) |

## Portfolio program

| ID       | Feature                                     | Status   | Specification |
| -------- | ------------------------------------------- | -------- | ------------- |
| INTEG-001 | Mock payment simulator and Integration Lab  | Verified | [`INTEG-001-mock-payment-simulator.md`](./specs/integ/INTEG-001-mock-payment-simulator.md) |
| INTEG-002 | ESS cloud simulators (PayStation + GotiSMS) | Implemented — tests pass; live smoke pending deploy | [`INTEG-002-ess-cloud-simulators.md`](./specs/integ/INTEG-002-ess-cloud-simulators.md) |
| DEMO-001 | Isolated demo sessions and role presets      | Verified | [`DEMO-001-isolated-demo-sessions.md`](./specs/demo/DEMO-001-isolated-demo-sessions.md) |

## Notes

1. Historical planning index; current implementation status is recorded per row and reconciled in `docs/portfolio/audit-report.md`.
2. Confirm exact scope and release priority against `docs/product-specs.md` before approving a feature.
3. Combine or split entries if discovery shows a more useful implementation slice. Preserve IDs once they have been referenced by code, tests, or other documentation; mark retired IDs as superseded rather than reusing them.
