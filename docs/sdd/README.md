# ForgeERP — Specification-Driven Development (SDD)

> **Purpose:** Define a lightweight, repeatable way to clarify, specify, implement, and verify ForgeERP features.  
> **Approach:** Specification-first, human-reviewed, implementation-led by the approved scope.  
> **Status:** Proposed working standard  
> **Version:** 1.0  
> **Last updated:** 29 November 2026

---

## 1. Why this directory exists

This directory contains the working rules and templates for building ForgeERP through **Specification-Driven Development (SDD)**.

The goal is not to create a large process or generate the application from specifications. The goal is to make sure that a feature is understood before implementation starts, that important business behavior is written down, and that the finished feature can be checked against clear acceptance criteria.

For ForgeERP, SDD should help answer five practical questions:

1. What problem are we solving for the user?
2. What should happen in the normal and exceptional business flows?
3. What rules, permissions, and data changes must be respected?
4. What exactly is included in this implementation slice?
5. How will we prove that it works?

A feature specification is a shared agreement between product intent and implementation. It is not a replacement for code, tests, API documentation, or technical architecture.

## 2. Source-of-truth documents

Keep each document responsible for a different kind of decision. Avoid copying the same requirements into several places.

| Document                 | Source of truth for                                                                                      | Location                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Product specifications   | Product goals, release scope, personas, module requirements, business rules, and product acceptance      | [`../product-specs.md`](../product-specs.md)                         |
| Product blueprint        | Navigation, screen concepts, user journeys, shared UX patterns, and product vocabulary                   | [`../product-blueprint.md`](../product-blueprint.md)                 |
| SDD documents            | Feature-level behavior, validation, permissions, states, edge cases, and acceptance scenarios            | [`specs/`](./specs/) (all P0 specs S1–S8 Verified) |
| Technical architecture   | Application structure, module boundaries, database conventions, API conventions, and engineering choices | [`../technical-arch-v1.1.md`](../technical-arch-v1.1.md)             |
| Sprint plan              | Sprint sequencing, implementation slices, and the user confirmation/consent record                      | [`sprint-plan.md`](./sprint-plan.md)                                  |
| Testing strategy         | Progressive test-driven development: unit → integration → API → E2E                                    | [`testing-strategy.md`](./testing-strategy.md)                        |
| Code and automated tests | Actual implemented behavior                                                                              | `apps/` and test directories (planned; no code yet)                   |

If two documents conflict, do not silently choose one. Record the conflict, identify the owner of the decision, and update the appropriate source-of-truth document.

## 3. Agreed implementation context

All feature specifications must respect the current ForgeERP baseline:

- **Architecture:** one modular-monolith application, not microservices.
- **Backend:** NestJS with a REST API.
- **Database:** PostgreSQL using Drizzle ORM.
- **Frontend:** React with Vite and TypeScript.
- **Frontend tooling:** TanStack Router, Query, Table, and Form where appropriate.
- **UI system:** customized shadcn/ui components and shared design tokens.
- **Workspace:** pnpm and Turborepo monorepo.
- **Local dependencies:** Docker Compose only where useful for local development.

These are implementation guardrails. A feature spec should describe user-visible behavior and business rules first. It should not invent extra infrastructure or prescribe a new architectural pattern for every feature.

## 4. How to use SDD

Use this small lifecycle for each meaningful feature or workflow:

```text
Idea / Product requirement
          |
          v
Clarify scope and user outcome
          |
          v
Write or update feature specification
          |
          v
Review business rules and acceptance criteria
          |
          v
Approve the implementation slice
          |
          v
Implement backend + frontend + database changes
          |
          v
Run automated tests and manual workflow checks
          |
          v
Update the spec and mark the feature verified
```

The specification should be written or updated **before** implementation of a meaningful feature starts. Small fixes that do not change business behavior may use a concise task note instead of a full feature spec.

### Recommended sequence

1. Read the relevant sections of `product-specs.md` and `product-blueprint.md`.
2. Create a feature spec from [`feature-spec-template.md`](./feature-spec-template.md).
3. Give the feature a stable ID and link the parent product requirements.
4. Describe the happy path, important alternatives, business rules, permissions, and acceptance criteria.
5. Review unresolved questions before coding.
6. Break the approved scope into small implementation tasks using [`implementation-task-template.md`](./implementation-task-template.md).
7. Implement the feature in the existing monolith using the agreed stack.
8. Verify the acceptance criteria and update the spec with any approved clarification.

**Mandatory gate:** do not begin step 7 (implementation) until the user has confirmed the feature spec and given explicit consent for that slice. Consent is recorded per sprint in [`sprint-plan.md`](./sprint-plan.md) §6 and does not authorize the next sprint. See [`workflow.md`](./workflow.md) §3.

## 5. Directory structure

```text
docs/
├── product-specs.md
├── product-blueprint.md
├── technical-arch-v1.1.md
│
└── sdd/
    ├── README.md
    ├── workflow.md
    ├── specification-standards.md
    ├── spec-index.md
    ├── sprint-plan.md
    ├── testing-strategy.md
    ├── feature-spec-template.md
    ├── change-proposal-template.md
    ├── implementation-task-template.md
    │
    └── specs/
        ├── org/
        │   └── ORG-001-organization-context.md
        ├── auth/
        │   ├── AUTH-001-login-and-session.md
        │   ├── AUTH-002-organization-membership.md
        │   └── AUTH-003-roles-and-permissions.md
        ├── cat/
        │   ├── CAT-001-products.md
        │   ├── CAT-002-units-of-measure.md
        │   └── CAT-003-product-tracking.md
        ├── bp/
        │   ├── BP-001-customers.md
        │   └── BP-002-suppliers.md
        ├── inv/
        │   ├── INV-001-warehouses-and-locations.md
        │   ├── INV-002-stock-balances-and-movements.md
        │   ├── INV-003-goods-receipt.md
        │   ├── INV-004-goods-issue.md
        │   └── INV-005-reservations.md
        ├── proc/
        │   ├── PROC-001-purchase-requisition.md
        │   ├── PROC-002-purchase-orders.md
        │   ├── PROC-003-receive-against-po.md
        │   └── PROC-004-supplier-bills.md
        ├── mfg/
        │   ├── MFG-001-bill-of-materials.md
        │   ├── MFG-002-work-orders.md
        │   ├── MFG-003-material-issue-consumption.md
        │   └── MFG-004-production-output.md
        ├── sales/
        │   ├── SALES-001-quotations.md
        │   ├── SALES-002-sales-orders.md
        │   ├── SALES-003-sales-reservations.md
        │   ├── SALES-004-deliveries.md
        │   └── SALES-005-invoices-receipts.md
        └── fin/
            ├── FIN-001-chart-of-accounts.md
            ├── FIN-002-journal-posting.md
            ├── FIN-003-receivables.md
            ├── FIN-004-payables.md
            ├── FIN-005-ledger-trial-balance.md
            └── FIN-006-financial-statements.md
        ├── rep/
        │   └── REP-001-dashboards-reports.md
        ├── audit/
        │   └── AUDIT-001-activity-history.md
        └── notif/
            └── NOTIF-001-in-app-notifications.md
```

The three templates live directly in `docs/sdd/`, not in a `templates/` subdirectory.
A `docs/architecture/` directory is planned but does not exist yet. Feature specs are grouped by business module under `docs/sdd/specs/`.

Keep specifications grouped by business module, not by frontend or backend layer. For example, a sales-order specification should describe the complete feature, even if implementation work touches the API, database, and React application.

## 6. Specification status

Use one of these statuses in the front matter of each feature spec:

| Status        | Meaning                                                             |
| ------------- | ------------------------------------------------------------------- |
| `Draft`       | Being written; behavior or scope may still change.                  |
| `In Review`   | Ready for product/business/engineering review.                      |
| `Approved`    | Scope and acceptance criteria are agreed; implementation may begin. |
| `In Progress` | Implementation is underway.                                         |
| `Implemented` | Code is complete but final verification is not yet recorded.        |
| `Verified`    | Acceptance criteria and required tests have passed.                 |
| `Deferred`    | Intentionally postponed; not part of the current delivery slice.    |
| `Superseded`  | Replaced by another specification or decision.                      |

Do not mark a feature `Verified` just because its UI exists or its endpoints return success. Its business behavior must be checked.

## 7. Requirement IDs and language

Use concise, stable IDs so a requirement can be referenced from implementation tasks and tests.

Suggested formats:

- `FR-INV-001` — functional requirement in Inventory.
- `BR-INV-001` — business rule in Inventory.
- `AC-INV-001` — acceptance criterion in Inventory.
- `NFR-APP-001` — non-functional requirement applying to the application.

Suggested module codes: `AUTH`, `ORG`, `CAT`, `BP`, `SALES`, `PROC`, `INV`, `MFG`, `FIN`, `REP`, `NOTIF`, `AUDIT`.

Use requirement words consistently:

- **MUST** — mandatory for the specified release or behavior.
- **SHOULD** — expected unless a reason to defer is recorded.
- **MAY** — optional or future behavior.

Do not create an ID for every sentence. IDs are useful for requirements that need to be discussed, tested, traced, or changed independently.

## 8. What a good feature specification contains

A feature spec should be concise enough to read and detailed enough to build and verify. Include the sections that apply:

- User problem and desired outcome.
- Actors and preconditions.
- In-scope and out-of-scope behavior.
- Main workflow and meaningful alternative flows.
- Business rules and validation.
- Document or entity lifecycle, where relevant.
- Permissions and organization scope.
- Important UI behavior and user feedback.
- REST API behavior at the functional level.
- Data impact and transaction expectations.
- Acceptance criteria, including negative cases.
- Dependencies and unresolved questions.

Do not duplicate the full product overview, full database schema, or technical architecture inside every feature spec. Link to the authoritative document instead.

## 9. Review and completion rules

Before approval, use the readiness checks in [`workflow.md`](./workflow.md). Approval and implementation require the user's explicit confirmation and consent as described in [`workflow.md`](./workflow.md) §3 and recorded in [`sprint-plan.md`](./sprint-plan.md). Before marking a feature verified, use the completion checks in [`workflow.md`](./workflow.md) and the detailed guidance in [`specification-standards.md`](./specification-standards.md).

A feature is not complete when only one layer is finished. For a user-facing ERP workflow, the relevant backend behavior, persisted data, frontend states, permissions, and tests should all agree.

## 10. First specifications to create

Create and implement feature specs in dependency order. Recommended starting sequence:

1. Organization creation and organization context.
2. User login, sessions, and organization membership.
3. Roles and permissions.
4. Product and unit-of-measure management.
5. Warehouse setup and stock movement foundations.
6. Goods receipt and goods issue.
7. Purchase orders and receiving.
8. Bills of Materials and work orders.
9. Sales orders and delivery.
10. Invoices, payments, and basic accounting posting.

The sequence is a recommendation, not a mandate to write every detailed specification up front. Specify the next coherent implementation slice, then continue.

---

## Related documents

- [`workflow.md`](./workflow.md) — practical SDD lifecycle and readiness/completion checks.
- [`specification-standards.md`](./specification-standards.md) — writing standards for clear, testable specs.
- [`spec-index.md`](./spec-index.md) — index of planned and active feature specifications.
- [`sprint-plan.md`](./sprint-plan.md) — major implementation plan, sprint sequence, and consent record.
- [`testing-strategy.md`](./testing-strategy.md) — progressive test-driven development and required test levels.
- [`hardening-plan.md`](./hardening-plan.md) — P0 hardening slice (browser E2E, lint/CI, backup/restore, acceptance walkthrough).
- [`gap-analysis.md`](./gap-analysis.md) — P0 gap register and consent record.
- [`gap-closure-plan.md`](./gap-closure-plan.md) — slices and order for closing the gaps.
- [`post-p0-plan.md`](./post-p0-plan.md) — post-P0 slices (branches, returns, finance depth) and consent record.
- [`remaining-plan.md`](./remaining-plan.md) — remaining-work slices (print/PDF, E2E, multi-currency, CRM/HRM/assets, gated statutory, deferred treasury).
- [`change-proposals/`](./change-proposals/) — architecture/scope change proposals (background jobs and async processing).
- [`async-plan.md`](./async-plan.md) — Redis/BullMQ background-job slices under ADR 0001.
- [`operational-readiness-plan.md`](./operational-readiness-plan.md) — operational gap slices (identity lifecycle, email, audit, observability, privacy).
- [`partials-closure-plan.md`](./partials-closure-plan.md) — follow-up slices for the five documented partials.
- [`next-slices-plan.md`](./next-slices-plan.md) — verification UI, SMTP validation, statutory review/evidence slices.
- [`feature-spec-template.md`](./feature-spec-template.md) — detailed feature specification template.
- [`change-proposal-template.md`](./change-proposal-template.md) — template for proposing a change to agreed product behavior.
- [`implementation-task-template.md`](./implementation-task-template.md) — small implementation task template.
