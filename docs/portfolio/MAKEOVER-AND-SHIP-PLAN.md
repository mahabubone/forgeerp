# ForgeERP — Portfolio Makeover, Completion & Public Showcase Delivery Plan

> **Repository:** <https://github.com/mahabubone/forgeerp>  
> **Target outcome:** A polished, safe, publicly accessible, interactive portfolio project that demonstrates end-to-end full-stack engineering and product ownership.  
> **Execution model:** One lead/orchestrator agent coordinating bounded specialist agents.  
> **Plan status:** Execution authorized by the owner as one bounded Portfolio Program (see `AGENTS.md` §3.9). Phases 0–6 and the local release candidate are complete; the owner subsequently approved and provisioned a free-tier cloud deployment (Netlify `https://forgerp-demo.netlify.app`, Render `https://forgerp-api.onrender.com`, Neon `forgerp-demo`, Upstash TLS Redis, ESS simulators, Brevo SMTP) on 2026-12-26. The historical Phase 7 VPS path and Phase 8 public-announcement tasks remain owner-gated.  
> **Amendment (2026-12-24, owner-directed):** the owner subsequently approved a bounded free-tier cloud deployment profile: Render (API + embedded worker), Neon PostgreSQL, Netlify SPA, external free TLS Redis, ESS mock simulators for PayStation/GotiSMS, and explicit Brevo SMTP for real non-demo email. This supersedes the plan's blanket "no external simulator/email contact in demo mode" statements for the cloud profile only; local/CI defaults remain in-process and simulated. See ADR 0005, INTEG-002 and [`cloud-deployment.md`](./cloud-deployment.md). The owner subsequently approved live deployment via CLIs/API; it is live since 2026-12-26 at `https://forgerp-demo.netlify.app` and `https://forgerp-api.onrender.com` (branch `dev`, commit `e52ffc2`).  
> **Product positioning:** Manufacturing-first ERP and business operations platform for a fictional Bangladeshi furniture manufacturer.  
> **Demo business:** Northstar Furniture Works · BDT · Asia/Dhaka.

---

## 0. Mission and definition of success

Turn the existing ForgeERP repository into a complete portfolio showcase without restarting it or gratuitously changing its architecture.

The finished project must let a visitor:

1. Understand what ForgeERP is and what problem it solves from a polished public landing page.
2. Enter a safe, clearly marked demo environment without needing a personal account or access to real customer data.
3. Explore realistic manufacturing and business workflows across procurement, inventory, production, sales and finance.
4. Execute a small set of meaningful demo actions and see their effects across the application.
5. Inspect a simulated external-integration environment for payments and messaging without contacting real providers.
6. Understand the engineering behind the product through concise architecture, data-model, workflow, testing and deployment documentation.
7. Reach the deployed application reliably over the owner's NetBird/reverse-proxy public hostname.

The project should communicate that its owner can take responsibility for the whole lifecycle: requirements, product design, frontend, backend, data integrity, integration design, automated testing, deployment, operations and documentation.

**This is a portfolio/demo release, not a claim that ForgeERP is certified, legally compliant, production-ready for paying customers, or equivalent to a commercial ERP suite.**

### Primary success statement

A technically experienced reviewer should be able to spend 5–10 minutes with ForgeERP and see a coherent product, complete at least one real business workflow, understand its architecture, inspect automated quality evidence and identify the individual engineering decisions made by the project owner.

---

## 1. Current repository baseline and constraints

The plan is based on the public repository documentation and current `main` branch visible during plan preparation. Every claim below must be rechecked locally by the first audit agent before implementation.

### 1.1 Repository structure documented today

- `apps/api` — NestJS REST API, Drizzle ORM and PostgreSQL.
- `apps/web` — React/Vite SPA using TanStack Router, Query, Table and Form.
- `packages/ui` — shared customized shadcn-style UI system.
- pnpm workspace and Turborepo monorepo.
- Redis/BullMQ worker exists for explicitly scoped background processing.
- Docker Compose is documented for local dependencies, not as a reason to introduce a production orchestration platform.

### 1.2 Existing documented product scope

Organization/access, catalog and partners, inventory, procurement, manufacturing, sales, finance, reporting, audit history, notifications and demo data are described as implemented. Additional documents describe branches, returns/credit notes, finance depth, print/PDF, multi-currency, CRM/HRM/fixed assets and operational-readiness slices.

Treat these as **claims to verify**, not proof that every user journey is correct in a running deployment. The code, tests, migrations, UI and actual runtime behavior are authoritative.

### 1.3 Existing source-of-truth documents to read first

Agents must inspect the current versions of these files before changing their subject area:

- `AGENTS.md` — repository rules, architecture and agent behavior.
- `README.md` — current project setup, test commands and claimed status.
- `docs/product-specs.md` — product purpose, scope, business rules, acceptance criteria and release plan.
- `docs/product-blueprint.md` — navigation, screens and user journeys.
- `docs/technical-arch-v1.1.md` — approved architecture baseline.
- `docs/sdd/README.md`, `docs/sdd/workflow.md`, `docs/sdd/specification-standards.md` — specification-driven workflow.
- `docs/sdd/spec-index.md`, `docs/sdd/sprint-plan.md` — existing specifications and implementation history.
- `docs/demo/README.md`, `docs/demo/screens.md`, `docs/demo/video-showcase/README.md` — demo and presentation material.
- `docs/operations/backup-restore.md` and relevant operational runbooks.
- `docs/audits/` and `docs/sdd/` audit/operational-readiness plans.

Do not duplicate these documents unnecessarily. Improve or cross-link existing material, and add new portfolio documentation under `docs/portfolio/`.

### 1.4 Known documentation discrepancies to verify and reconcile

The current public README contains at least one count inconsistency: the browser E2E section describes 88 tests while the current-status section reports 91 browser tests. The repository topics also include `tanstack-start`, while the documented and approved frontend architecture is React + Vite SPA. Audit whether the topic is stale and correct it if necessary.

Other README statements about verified slices, operational readiness, coverage and build/test success must be reproduced on a clean checkout. Never publish historic or unverified counts as current facts.

### 1.5 Architecture constraints — preserve unless the audit proves a concrete need

The approved baseline is a practical modular monolith:

- One NestJS backend.
- One React SPA.
- One PostgreSQL database.
- REST API between frontend and backend.
- Drizzle ORM and reviewed SQL migrations.
- pnpm + Turborepo workspace.
- Shared customized shadcn-based UI system.
- Feature-oriented modules and direct NestJS dependency injection where required.
- Redis/BullMQ only for explicitly justified background work covered by the existing ADR/specification process.

Do not introduce microservices, Kubernetes, a second ORM, CQRS, a new event bus, a generic plugin framework, a separate marketing frontend, or a new state-management library merely to make the portfolio sound more sophisticated. The mock integration lab should fit the existing architecture unless the source audit demonstrates a real requirement that cannot be met in-process.

### 1.6 ERP data-integrity rules are non-negotiable

Agents must preserve and test the following rules from `AGENTS.md`:

- No JavaScript floating-point arithmetic for money; use decimal-safe calculations and database `numeric` types.
- Persist currency explicitly with monetary values.
- Do not silently mutate posted financial records; use a correction/reversal workflow.
- Inventory changes must be traceable through stock movements/ledger records.
- Distinguish on-hand, reserved and available quantities where required.
- Protect reservation/deduction against concurrent requests.
- Prevent duplicate processing of commands that can create stock or financial effects.
- Model document state transitions explicitly.
- Scope tenant-owned operations to the authenticated organization and test cross-tenant denial.
- Enforce authorization at the API; frontend hiding is only a presentation behavior.

---

## 2. Scope boundaries

### 2.1 In scope

- Verify the real current state of all documented modules and workflows.
- Fix material defects that prevent the core demo from working correctly.
- Improve the public-facing visual identity and product presentation.
- Improve the existing ERP UI where needed for a clear, consistent demo.
- Make core business journeys work end-to-end with realistic fictional data.
- Add safe mock/simulated integration capabilities where real external providers are not connected.
- Add a visitor-friendly demo entry and guardrails.
- Improve security, configuration validation, observability and operational docs for public demo exposure.
- Deploy to the owner's VPS through the owner's NetBird/reverse-proxy path.
- Publish truthful project documentation, screenshots and a short walkthrough.

### 2.2 Explicitly out of scope

- Turning the project into a commercial SaaS business or onboarding real customers.
- Real payment processing, money movement, banking, card data or live payment credentials.
- Real SMS campaigns or paid third-party message delivery.
- Real customer/employee/patient data or confidential production data.
- National tax/statutory compliance claims or unreviewed accounting/legal claims.
- Microservices, Kubernetes, distributed infrastructure or multi-region architecture.
- A large new ERP module added merely to increase feature count.
- AI assistant features, predictive analytics or decorative features unrelated to the showcase.
- Replacing the current stack or rewriting working modules without documented evidence and approval.

### 2.3 Scope-change rule

When an agent discovers a significant gap, classify it as one of:

1. **Release blocker:** breaks a core journey, security, integrity or deployment; fix within this plan.
2. **Portfolio improvement:** materially improves demonstration quality and fits the architecture; add only if it does not threaten the release path.
3. **Out of scope:** a new product direction, major architecture change, regulated capability or significant cost; document it as a future consideration and do not implement.

The lead agent owns scope triage. Do not let individual agents expand scope independently.

---

## 3. Target user experience

### 3.1 Public experience

The public experience should be a product showcase, not an admin dashboard exposed to anonymous visitors.

Recommended routes (final paths can be adjusted to the existing router):

| Route | Purpose |
|---|---|
| `/` | Public ForgeERP landing page |
| `/features` | Module and business capability overview |
| `/architecture` | Engineering architecture overview |
| `/demo` | Demo explanation and launch entry |
| `/app/*` | ERP application |
| `/integrations` or `/app/settings/integrations` | Integration Lab, restricted to demo admin if operational controls are shown |
| `/api/v1/*` | REST API |
| `/api/docs` | Swagger/OpenAPI; public visibility must be intentionally decided and sensitive operations must not be exposed |

Prefer the existing React SPA and route structure. Do not add a second web application unless the audit establishes that doing so is necessary.

### 3.2 Landing-page information architecture

The landing page must answer, in this order:

1. **What is ForgeERP?** A manufacturing-first ERP and business operations platform.
2. **Who is the example business?** Northstar Furniture Works, a fictional furniture manufacturer in Bangladesh.
3. **What can it do?** Procurement, inventory, manufacturing, sales and finance connected in one workflow.
4. **What can I try?** A clearly labelled interactive demo.
5. **How was it built?** Stack, architecture, database, integration and test highlights.
6. **Where can I inspect the work?** GitHub repository, documentation and demo.

Required sections:

- Hero with concise positioning and primary “Explore live demo” CTA.
- Product/application screenshots from the real running project (not invented UI mockups presented as real).
- Connected workflow overview.
- Module/capability grid.
- Engineering highlights and architecture diagram.
- Technology stack (only technologies verified in source).
- Integration simulation explanation.
- Quality evidence (actual test results and date/commit when practical).
- Demo safety notice and limitations.
- Links to repository and technical documentation.

### 3.3 ERP application experience

The ERP should look and behave like a coherent, usable business application, not a collection of unrelated generated pages.

Audit and improve:

- Login and demo entry.
- Application shell, navigation, breadcrumbs and active states.
- Overview dashboard: KPIs must be derived from real seeded records and navigate to their source lists/reports.
- Module list/detail/form patterns.
- Data tables: pagination, filtering, sorting, empty/loading/error states.
- Detail screens: document status, source references, related records and audit history.
- Forms: labels, validation, helpful errors, disabled/submitting/success states.
- Destructive/finalizing actions: clear confirmation and accurate server-confirmed result.
- Responsive behavior at desktop, tablet and small mobile widths.
- Keyboard navigation, visible focus and semantic accessibility.

Do not redesign every module independently. Establish shared tokens and patterns in `packages/ui`, then apply them consistently. Keep business-specific compositions in their feature packages.

### 3.4 Visual direction

Use a modern, professional B2B manufacturing software identity: disciplined typography, clear information hierarchy, restrained color, confident but quiet surfaces, consistent spacing, legible data density and high-quality charts/tables. Avoid overusing gradients, oversized marketing typography inside the operational application, excessive cards, glassmorphism or animation that slows down routine workflows.

The final visual system must be implemented using the repository's existing Tailwind/shadcn tokens and reusable primitives.

---

## 4. Core demo narrative and business journeys

The demo must tell one continuous story using fictional records:

**Purchase raw materials → receive stock → plan production → consume materials → receive finished goods → sell and deliver products → invoice the customer → record payment → inspect financial results.**

This narrative already matches the documented product promise. The audit agent must map every step to actual UI routes, API endpoints, services, schema tables and tests.

### Required journey A — Procure and receive

1. Open supplier and raw-material records.
2. Create a purchase order with valid quantities and prices.
3. Approve/confirm it using the existing document-state workflow.
4. Record a partial or full goods receipt.
5. Verify the stock movement and updated on-hand/available values.
6. Verify the source document and audit history are traceable.
7. If supplier bills/accounting are part of the verified supported flow, inspect the corresponding payable and journal impact.

### Required journey B — Manufacture

1. Open a finished product and its active BOM revision.
2. Create a work order for a selected quantity.
3. Verify required materials and availability.
4. Issue/consume material through the documented operation.
5. Record output and any allowed scrap.
6. Verify raw-material and finished-goods movements.
7. Verify work-order state, source references, costs and audit events.

### Required journey C — Sell and collect

1. Create a sales order for available finished goods.
2. Reserve stock.
3. Fulfil/deliver the order.
4. Generate/post the invoice through the correct state transition.
5. Initiate a **simulated** customer payment (after the integration lab is complete).
6. Receive/validate the simulated provider confirmation.
7. Verify invoice settlement, receivables and journal entries.
8. Verify duplicate callback or repeated submit does not double-settle or duplicate accounting effects.

### Required journey D — Inspect the result

1. Open the relevant stock and movement views.
2. Open source documents and audit history.
3. Open the customer invoice/payment view.
4. Open trial balance and relevant financial reports.
5. Confirm totals can be traced to posted source records.

### Acceptance rule

A journey is not complete because the UI button works. The UI state, API response, database records, inventory effects, accounting effects and audit evidence must all agree. Any failure in one layer blocks the journey's “Verified” status.

---

## 5. Integration Simulator / Integration Lab

### 5.1 Objective

Provide a safe, visible demonstration of how ForgeERP integrates with external service providers without contacting real services or requiring production credentials.

The simulator is an internal demo capability inside the existing modular monolith. It is not a new independently deployed microservice unless a future approved architecture change requires one.

### 5.2 Design rules

- Model only provider boundaries that correspond to real workflows in the application.
- Keep the existing simple NestJS controller → service → Drizzle flow.
- Introduce provider interfaces/adapters only where they solve the concrete need to swap simulated and future real providers.
- Default the public demo environment to mock providers; fail closed if a real provider is accidentally configured in demo mode.
- Do not store real API keys or expose provider secrets to the browser.
- Mark every simulated operation clearly in the UI and persisted records.
- Preserve existing idempotency, transaction and accounting rules.
- Network calls must not occur inside an open database transaction.
- Do not claim a payment is settled until a validated provider result/callback has been processed.

### 5.3 Payment Gateway Simulator — required

**Purpose:** demonstrate an ERP payment-provider integration attached to invoice collection.

Suggested provider contract (adapt names to established code conventions):

- Create payment intent/request for an invoice and amount.
- Return mock provider reference, status and safe display metadata.
- Query status.
- Simulate provider callback/webhook.
- Simulate refund only if the existing finance model supports a safe reversal/refund flow.

Required scenarios:

- Success.
- Pending / delayed confirmation.
- Failure / decline.
- Duplicate callback.
- Invalid signature.
- Unknown provider reference.
- Callback replay.
- Timeout or unavailable simulator response.

Required persisted evidence:

- Internal payment request ID.
- Provider reference.
- Invoice/organization reference.
- Amount and currency.
- Current status and status timestamps.
- Idempotency key or equivalent duplicate-protection mechanism.
- Sanitized request/response or event metadata (never secrets/card data).
- Webhook receipt/processing result.
- Audit trail.

Required behavior:

- Validate organization access and invoice state before creating a request.
- Prevent amount/currency mismatch.
- Validate callback signature using a demo-only signing secret held server-side.
- Make callback processing idempotent.
- Ensure a duplicate success callback cannot create a second receipt or journal posting.
- Update invoice/payment/accounting state through existing finance services and transactions.
- Use correction/reversal behavior for any supported refund; never mutate posted entries silently.

**Never collect or store PAN, CVV, bank login details or actual payment credentials.** The UI must show a persistent “SIMULATED PAYMENT — NO REAL MONEY MOVES” notice.

### 5.4 SMS Gateway Simulator — required if SMS is not already covered by a verified provider abstraction

Provide a mock SMS provider for a narrow set of existing notifications only.

Capabilities:

- Accept a message template/key and masked or fictional recipient.
- Record a provider message reference.
- Simulate queued, sent, delivered and failed states.
- Inspect delivery attempts and failure reason.
- Retry only where idempotency and notification policy permit.

No real SMS is sent. Use obviously fictional phone numbers in all seed data. Avoid generating real OTPs to real numbers.

### 5.5 Email delivery — reuse before rebuilding

Audit the existing email-delivery implementation and its operational-readiness work first. If it already supports a provider boundary and safe test/demo transport, reuse it. Mailpit or the current local email catcher can remain a developer tool. Do not build a second email subsystem just to repeat existing capability.

The portfolio should document the actual email approach and show message status/log evidence only if the current implementation supports it.

### 5.6 Webhook / event inspection — required as part of the integration lab

Provide a restricted Integration Lab view that can show:

- Simulated provider transactions.
- Inbound callback/event records.
- Signature and validation outcome.
- Processing status and attempts.
- Idempotency result (first accepted vs duplicate ignored).
- Timestamp and related invoice/payment reference.
- Safe replay action for eligible failed events, guarded by permission and confirmation.

No arbitrary user-supplied URL delivery, SSRF-prone callback target editor or open webhook relay is needed. Keep the simulator deterministic and local to the application.

### 5.7 Integration Lab user interface

Recommended areas:

- Provider status cards: “Mock mode active”.
- Payment transactions table with status filters.
- Event/webhook inbox with payload preview (sanitized).
- Attempt timeline.
- Scenario controls: success, pending, fail, duplicate callback, invalid signature.
- SMS delivery log.
- Clear labels and no real-provider credentials/configuration in public demo.

Only authorized demo administrator users can change simulator scenarios or replay an event. Read-only visitors may inspect safe event history if it improves the tour.

### 5.8 Integration tests

At minimum:

- Payment request creation for valid invoice.
- Reject wrong organization and wrong invoice status.
- Reject amount/currency mismatch.
- Success callback settles once.
- Duplicate callback has no duplicate financial effect.
- Invalid signature is rejected and logged safely.
- Failure/pending do not settle the invoice.
- Concurrent duplicate callback processing is safe.
- SMS state transitions and retry behavior are deterministic.
- Real providers cannot be selected in public-demo mode.

---

## 6. Demo access, tenancy and safety

### 6.1 Two layers of access

**Public showcase:** anonymous visitors can read product information, architecture, screenshots and demo instructions.

**Interactive application:** visitors enter a clearly labelled, isolated demo context with restricted capabilities.

Do not expose the normal administrator account or a shared default password from `.env.example` to the internet.

### 6.2 Recommended demo-session design

Prefer an isolated time-limited demo tenant/session per visitor so one visitor cannot overwrite another visitor's work and demo reset does not destroy another person's active walkthrough.

A demo session should:

- Be created only through a dedicated, rate-limited server endpoint.
- Use a dedicated internal demo provisioning service, not public self-registration.
- Provision fictional Northstar-style data from an approved seed template.
- Issue a short-lived session with a restricted role/capability set.
- Have a clear expiry (default target: 45–60 minutes; final value configured server-side).
- Be capped by IP/session and total active sessions to protect the VPS.
- Be automatically cleaned up after expiry using a safe, tested cleanup procedure.
- Never grant access to non-demo organizations.
- Never grant production-like superadmin privileges.

If tenant cloning or safe cleanup is not feasible within the existing schema and release budget, use the fallback: an immutable public read-only demo tenant plus a separate tightly restricted interactive demo workspace with a controlled scheduled reset. Document the trade-off. Do not silently implement an unsafe shared-write demo.

### 6.3 Demo role presets

Provide concise role presets aligned with existing role/permission implementation:

- Executive / Viewer — inspect dashboards, reports and documents.
- Warehouse — inspect stock and perform specifically allowed demo movements.
- Production — inspect BOMs/work orders and perform allowed production steps.
- Sales — create/inspect allowed sales documents and simulate invoice payment.
- Demo Administrator — inspect Integration Lab and reset only the current demo workspace if authorized.

Reuse existing roles/permissions where possible. Do not invent a parallel authorization system.

### 6.4 Public-demo restrictions

- No public registration, invitation sending or password-reset email to arbitrary addresses.
- No real payment, SMS or external email delivery.
- No actual customer/employee personal data.
- No unrestricted document upload; if upload is demonstrably required, enforce content type, file size, storage limits, safe filenames and access control.
- Rate-limit login, session creation, API mutation and simulator operations.
- Protect cookie/session settings, CORS, CSRF where applicable, request validation and security headers.
- Keep database, Redis and internal management interfaces private.
- Prevent demo sessions from listing, exporting or mutating other organizations.
- Disable public destructive operations outside the current demo tenant.
- Make demo state disposable and non-authoritative.
- Add a visible banner: “Portfolio demo — fictional data; no real transactions or messages.”

---

## 7. Agent organization and collaboration protocol

Use agents as bounded specialists. A lead agent must own integration, sequencing, acceptance decisions and scope.

### 7.1 Roles

| Agent | Responsibility | May work in parallel? |
|---|---|---|
| **Lead / Orchestrator** | Owns plan, task board, contracts, merges, scope, release gates and final report. | No; coordinates all agents. |
| **Repository Auditor** | Read-only audit of source, docs, schemas, scripts, test status and runtime gaps. | First; then available for reviews. |
| **Backend / ERP Agent** | Fixes core workflow defects, business rules, persistence, API and integration simulator. | Yes, on isolated task branches after contracts are set. |
| **Frontend / UX Agent** | Builds public presentation and improves ERP application UX using existing UI system. | Yes, after route/API/data contracts are agreed. |
| **QA / Security Agent** | Adds regression, integration, API, E2E, accessibility and security checks; reviews other agents' work. | Yes; should not edit the same files as feature agents. |
| **Platform / DevOps Agent** | CI/CD, VPS deployment artefacts, reverse-proxy route requirements, backups, health checks and runbooks. | Yes, after service/port/environment contracts are known. |
| **Docs / Portfolio Agent** | Maintains README, architecture docs, diagrams, screenshots, walkthrough and release notes. | Yes, but must use verified implementation details. |

One agent may fill multiple roles when only one coding agent is available. Do not force parallelism where it creates merge conflicts.

### 7.2 Agent startup instructions

Every agent must:

1. Read the root `AGENTS.md` and relevant source-of-truth docs.
2. Inspect current Git status and preserve uncommitted owner changes.
3. Inspect code and tests before assuming documented functionality exists.
4. Work on a focused branch/worktree or clearly isolated file ownership.
5. Avoid destructive Git/database commands.
6. Never modify production data or infrastructure during local implementation.
7. Write/adjust tests before or alongside behavior changes.
8. Update docs in the same task when behavior/contracts/configuration change.
9. Run tests it can actually run and report exact commands/results.
10. Return a concise handoff: summary, files changed, tests run, test failures, risks, migration notes and next dependency.

### 7.3 One-program authorization model

The existing repository instructions require user confirmation for each sprint/slice. That process can make a multi-agent makeover pause repeatedly. Before implementation, the lead agent should update `AGENTS.md` and the relevant SDD plan with a narrow **portfolio-program exception**:

- When the owner explicitly tells agents to execute this named Portfolio Makeover & Ship Plan, that instruction authorizes the bounded tasks and phases in this plan as one program.
- Agents may proceed through the listed tasks in dependency order without requesting approval after every task or phase.
- This does **not** authorize scope expansion or a new architecture.
- Human approval is still mandatory for DNS changes, public ingress activation, production secrets, paid services, third-party provider credentials, destructive data operations, database reset/drop, irreversible migrations on deployed data, public release announcements, or any materially changed scope.
- Agents must pause and explain blockers where a task cannot be completed safely from available repository/environment information.

The current user request creates this plan; it does not itself grant agents access to the VPS or authorize a live deployment. The owner should explicitly start execution and separately approve the release gate that activates public access.

### 7.4 Parallel work rules

- The lead agent assigns one owner per task and declares file boundaries.
- Frontend and backend agents may work in parallel after API contracts and routes are agreed.
- QA agent can add tests against agreed contracts, but should coordinate test fixture/schema ownership with backend agent.
- DevOps may prepare scripts and documentation in parallel, but must not deploy until application release gates pass and the owner approves public activation.
- No two agents should simultaneously refactor the same shared UI package, root config, Drizzle schema or migration chain.
- Merge small, reviewable changes. Run the relevant regression suite after each integration batch.
- The lead agent must review all migrations, authorization changes, simulator callbacks and deployment scripts.

---

## 8. Delivery phases and task backlog

The phases below are the execution sequence. Each task has a durable deliverable and acceptance criteria. The lead agent may split tasks into smaller pull requests but must preserve the intent and dependency order.

### Phase 0 — Audit, baseline and scope lock

**Goal:** establish what actually works before changing it.

#### P0-01 — Repository and runtime audit

Owner: Repository Auditor. Read-only.

Tasks:

- Clone/check out the repository and record commit SHA and branch.
- Inspect all workspace packages, apps, scripts, env example, compose file, migrations, seeds, CI workflows and docs.
- Run the documented setup from a clean environment if feasible.
- Record Node/pnpm versions and actual package versions.
- Run lint, typecheck, tests and builds; record exact results and failures.
- Start the API, worker and web app; smoke-test health, login, routing and demo seed.
- Inventory all user-visible routes and module screens.
- Identify placeholder pages, disabled buttons, fake data, unimplemented actions, broken links and inconsistent states.
- Trace the four core journeys (procure, manufacture, sell/collect, inspect finance) through UI → endpoint → service → schema → tests.
- Inspect tenant scoping and role enforcement on reads and mutations.
- Inspect current email, background-job, PDF/upload, backup, health and observability implementations rather than trusting status documents.
- Record deployment assumptions and external services required.

Deliverable: `docs/portfolio/audit-report.md` with:

- Current commit and environment.
- Module/route inventory.
- Feature status matrix: Verified / Partially working / Broken / Missing / Not applicable.
- Core workflow trace maps.
- Test/build baseline with actual counts and command output summary.
- Security and public-exposure findings.
- Documentation discrepancies.
- Prioritized blockers and recommendations.

Acceptance:

- Every important feature claim is backed by a code path and a test or an observed manual workflow.
- Unverified claims are explicitly labelled.
- No source file is changed by the auditor.

#### P0-02 — Portfolio scope and execution alignment

Owner: Lead / Orchestrator.

Tasks:

- Review P0-01 findings.
- Classify work as release blocker, portfolio improvement or out of scope.
- Confirm that the existing architecture remains appropriate.
- Resolve conflicts between `AGENTS.md`, the existing SDD consent workflow and this portfolio program.
- Add the bounded one-program authorization exception described in §7.3, without weakening safety rules.
- Create a task board/checklist in `docs/portfolio/` and assign owners/dependencies.

Deliverables:

- `docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md` (this plan, committed into repo).
- `docs/portfolio/audit-report.md`.
- `docs/portfolio/task-status.md`.

Acceptance:

- Scope and non-goals are clear.
- Every task has an owner and acceptance criteria.
- No agent is blocked by contradictory instructions after the owner explicitly starts the program.

### Phase 1 — Engineering baseline and release safety

**Goal:** make the application reproducible, supportable and safe to expose before visual polish.

#### P1-01 — Clean-checkout reproducibility

Owner: Backend Agent + QA Agent.

- Verify documented prerequisites and package-manager pinning.
- Ensure `.env.example` contains every required non-secret setting with safe local defaults and descriptions.
- Ensure setup, migration, seed and start scripts work from a clean checkout.
- Ensure migrations apply in order and generated SQL is reviewed.
- Make test database preparation explicit and safe; never point tests at the demo/live database.
- Fix broken build/type/lint/test baseline failures that block release work.
- Verify the worker starts only when required and fails clearly when dependencies are unavailable.

Acceptance:

- A new developer can follow README instructions without undocumented steps.
- `pnpm install --frozen-lockfile`, migration, seed, app startup and required verification commands work in a clean environment.
- No secret is committed and local demo credentials are not safe defaults for public deployment.

#### P1-02 — Documentation and claim reconciliation

Owner: Docs Agent + Lead.

- Reconcile README test counts, scope claims, frontend naming and operational-readiness statements with actual tests and source.
- Remove stale TanStack Start claims/topics if the application is React/Vite SPA.
- Separate “implemented”, “tested”, “demo-supported”, “deferred” and “not production-certified” claims.
- Ensure `README.md` points to the portfolio plan, live demo, architecture docs and demo safety notice.
- Ensure commands and seed login details are accurate and clearly local-only.

Acceptance:

- No contradictory test count or stack description remains.
- Every public quality claim has evidence and a date/commit context where appropriate.

#### P1-03 — Public exposure security audit and fixes

Owner: QA/Security Agent + Backend Agent.

Audit/fix at minimum:

- Authentication/session handling and cookie flags.
- Password/session secrets and production config validation.
- CORS allowlist for the actual public origin(s).
- CSRF protection where cookie-based auth requires it.
- API request validation and safe error responses.
- Login, demo-session, simulator and expensive endpoint rate limits.
- Tenant isolation on all tenant-owned endpoints, exports and background jobs.
- Authorization on finance, inventory posting, user administration, audit and simulator operations.
- Secure headers, HTTPS assumptions and proxy trust configuration.
- Swagger exposure policy.
- File-upload limits/validation if upload feature is enabled.
- Secret scanning and dependency vulnerability checks.
- No database/Redis/admin port exposed publicly.

Acceptance:

- Cross-tenant negative tests pass.
- Unauthorized and rate-limited requests fail safely.
- Public demo has no route to a real provider or destructive global admin action.
- Findings are documented with severity and resolution status.

#### P1-04 — Health, logging and operational diagnostics

Owner: Platform Agent + Backend Agent.

- Verify live/ready health checks distinguish process liveness from database/Redis/dependency readiness.
- Use structured logs with request/correlation IDs where practical.
- Avoid logging passwords, tokens, cookies, secrets, full payment payloads or personal data.
- Verify worker failures are visible and actionable.
- Add a safe demo build/version indicator (commit SHA or release version).
- Document log location/retention and restart behavior.

Acceptance:

- Operator can identify whether web, API, database and worker are healthy without exposing secrets.
- Health endpoints reveal no sensitive configuration or infrastructure data.

### Phase 2 — Core ERP workflow completion and proof

**Goal:** make the application's defining business narrative reliable and demonstrable. Do not add modules simply to increase breadth.

#### P2-01 — Master-data and demo-seed audit

Owner: Backend Agent + Docs Agent.

- Verify Northstar seed data: products, units, warehouses, suppliers, customers, BOMs, work orders, purchase orders, sales orders, invoices and posted journals.
- Ensure references and quantities tell one coherent business story.
- Use fictional names, emails, phones and addresses.
- Ensure repeated seeding is deterministic and safe for local setup.
- Distinguish local seed accounts from public demo-session identities.

Acceptance:

- A clean demo database contains a coherent, explainable story.
- No realistic-looking personal data belongs to real people.

#### P2-02 — Procurement-to-stock workflow

Owner: Backend Agent; Frontend Agent supports UI defects.

- Verify PO creation, state transitions, partial/full receipt and duplicate submission handling.
- Verify goods receipt and stock movement are atomic.
- Verify quantity and unit conversion rules.
- Verify receiving warehouse and source-document references.
- Verify audit history and relevant supplier-bill/finance linkage if documented as supported.
- Fix only identified defects.

Acceptance:

- Automated API/E2E test creates/receives a PO and verifies stock movement and balances.
- Repeated/invalid operations do not duplicate stock.

#### P2-03 — Manufacturing workflow

Owner: Backend Agent; Frontend Agent supports UI defects.

- Verify active BOM revision selection and material requirement calculation.
- Verify work-order lifecycle.
- Verify material availability and issue/consumption.
- Verify finished-good output and allowed scrap.
- Verify stock ledger, cost calculations and audit links.
- Verify concurrent or repeated issue/output operations cannot duplicate inventory effects.

Acceptance:

- Automated test proves raw-material reduction and finished-goods increase from one work order.
- Work order and source transactions are traceable.

#### P2-04 — Sales-to-finance workflow

Owner: Backend Agent; Finance domain changes require focused review.

- Verify sales order, reservation, delivery and invoice lifecycle.
- Verify stock reservation and fulfilment behavior.
- Verify invoice/posting restrictions and payment allocation.
- Verify double-entry journals balance and reports derive from posted entries.
- Verify reversals and duplicate submits.
- Preserve existing manual payment receipt path; simulated provider payment must be an additional demonstrator, not a rewrite of finance.

Acceptance:

- Automated test proves order → reservation → delivery → invoice → receipt/settlement effects.
- Trial balance and relevant reports reconcile with posted entries.

#### P2-05 — End-to-end demo scenario suite

Owner: QA Agent.

- Add or stabilize one automated end-to-end journey covering procure → receive → manufacture → sell → invoice → simulated payment → report.
- Use deterministic fixtures and isolated test database.
- Capture failures with useful diagnostics.
- Keep browser tests stable and avoid timing sleeps where deterministic waits are possible.

Acceptance:

- Critical workflow passes on clean CI.
- Tests verify database/business outcomes, not only rendered UI success messages.

### Phase 3 — Product and UI makeover

**Goal:** make the public site and ERP app feel like one intentionally designed product.

#### P3-01 — UI/UX audit and design tokens

Owner: Frontend Agent; QA Agent reviews accessibility.

- Inventory current components, tokens, typography, density, table/form/dialog patterns.
- Identify inconsistent styles and accessibility defects.
- Establish semantic tokens and component variants in `packages/ui`.
- Define responsive breakpoints, page widths and navigation behavior.
- Document interaction conventions.

Acceptance:

- Design system changes are centralized and reusable.
- No duplicate feature-local versions of shared primitives are introduced.

#### P3-02 — Public landing and portfolio routes

Owner: Frontend Agent.

- Implement public landing page and required sections from §3.2.
- Build feature/capability overview and architecture presentation.
- Add CTA into the demo flow.
- Add GitHub, documentation and live-demo links only when destinations exist.
- Add proper page titles, metadata, favicon/brand mark and social preview metadata.
- Ensure no fabricated testimonial, customer logo, usage metric or real-client claim appears.

Acceptance:

- Landing page works at desktop, tablet and mobile widths.
- Primary demo CTA works.
- Content is accurate and distinguishes conceptual portfolio project from a commercial product.

#### P3-03 — ERP shell and module consistency

Owner: Frontend Agent.

- Improve application shell, sidebar/header, breadcrumbs and active route states.
- Unify list/detail/form layouts and status badges.
- Ensure consistent search/filter/pagination behavior.
- Add meaningful empty/loading/error/permission states.
- Ensure forms prevent accidental duplicate submission.
- Verify visible state changes only after server confirmation.
- Remove dead navigation items and nonfunctional buttons.

Acceptance:

- Every advertised module route either works or is clearly hidden/labelled as unavailable.
- Core workflows are understandable without developer tools.
- No dead links or misleading success state remains.

#### P3-04 — Dashboard and visual evidence

Owner: Frontend Agent + Docs Agent.

- Make dashboard values derived from API-backed data.
- Make KPI cards link to the source list/report.
- Use charts only when values are accurate and legible.
- Capture new screenshots from the running application and seeded demo.
- Store source image/screenshot metadata so screenshots can be regenerated.

Acceptance:

- Screenshots match the committed UI and real running app.
- No placeholder metric is presented as actual application data.

#### P3-05 — Accessibility and responsive QA

Owner: QA Agent.

- Verify keyboard-only navigation for main routes and dialogs.
- Verify visible focus, semantic labels, form errors and focus management.
- Verify contrast and non-color-only status communication.
- Check responsive layouts at representative viewport sizes.
- Add automated accessibility checks where stable and useful, plus manual checklist.

Acceptance:

- No critical keyboard or form accessibility blocker remains in the landing page or core demo workflows.
- Known noncritical exceptions are documented.

### Phase 4 — Integration Simulator

**Goal:** let a visitor inspect credible provider integration behavior without real external services.

#### P4-01 — Integration contract and data model spec

Owner: Backend Agent + Lead.

- Trace current payment receipt, email and notification capabilities.
- Write a focused spec for mock payment and callback state transitions.
- Reuse existing finance entities and provider patterns where possible.
- Decide whether SMS is justified by an actual current notification workflow; if not, defer it rather than invent a new product subsystem.
- Define sanitized persisted event/attempt data and permissions.
- Decide whether current BullMQ is needed; do not add queue infrastructure by default.

Deliverable: `docs/portfolio/integration-simulator-spec.md` plus any required ADR only if a material architectural decision is made.

Acceptance:

- Provider boundary, state machine, tenancy, idempotency and test cases are documented before code changes.

#### P4-02 — Mock payment adapter and workflow

Owner: Backend Agent.

- Implement only the smallest provider seam required by the current finance structure.
- Implement deterministic mock outcomes.
- Persist simulated transaction and event records.
- Validate amount/currency/invoice/organization.
- Implement signed callback verification and idempotent processing.
- Connect successful confirmation to existing receipt/payment allocation and accounting services.
- Keep provider calls outside DB transactions.
- Mark every record and UI state as simulated.

Acceptance:

- All P4 integration tests in §5.8 pass.
- No real payment provider can be called in demo mode.

#### P4-03 — Mock SMS adapter (conditional)

Owner: Backend Agent.

- Only proceed if P4-01 finds a concrete existing SMS use case.
- Add deterministic mock delivery records and state transitions.
- Add safe event logging and retry rules.

Acceptance:

- No network call to an SMS vendor exists in demo mode.
- Delivery state and retry behavior have tests.

#### P4-04 — Integration Lab UI

Owner: Frontend Agent.

- Implement provider status, payment transactions, event inbox and attempts timeline.
- Add safe demo scenario controls for authorized demo admin.
- Sanitize event payload display.
- Add clear simulation warnings.
- Add filters and useful empty/error states.

Acceptance:

- A reviewer can trigger/inspect mock success, pending and failure scenarios.
- Unauthorized users cannot replay events or change simulator settings.

#### P4-05 — Integration failure-path tests

Owner: QA Agent.

- Test duplicate, invalid, missing and out-of-order callbacks.
- Test concurrent duplicate submissions.
- Test tenant boundary failures.
- Test no double settlement/journal posting.
- Test UI failure feedback.

Acceptance:

- Critical failure paths are automated and passing.

### Phase 5 — Interactive demo environment

**Goal:** create a safe entry point for visitors and protect the shared VPS/database from abuse.

#### P5-01 — Demo entry and session provisioning

Owner: Backend Agent + Frontend Agent.

- Implement a dedicated demo-start route/CTA.
- Prefer isolated time-limited demo tenant creation using existing organization/membership/seed patterns.
- Issue least-privilege demo session identity.
- Add per-IP/session throttling, active-session cap and expiry.
- Prevent tenant selection via client-supplied arbitrary organization IDs.

Acceptance:

- Visitor can start a demo without self-registering.
- Demo session cannot access non-demo organizations.
- Concurrent visitors do not see or overwrite each other's mutable records.

#### P5-02 — Demo reset and expiry cleanup

Owner: Backend Agent + QA Agent.

- Implement safe expiration cleanup for only demo-owned data.
- If a background job is needed, use the existing approved worker only with a focused spec and tests.
- Prevent cleanup from affecting real/local non-demo records.
- Record cleanup outcomes without leaking visitor information.
- Add an operator-only emergency reset procedure.

Acceptance:

- Expiry cleanup is idempotent and tenant-scoped.
- Automated test proves non-demo organization data remains untouched.

#### P5-03 — Demo role presets and scenario guide

Owner: Frontend Agent + Docs Agent.

- Map roles to existing permission model.
- Offer a concise scenario guide inside the demo.
- Add “Start here” hints and contextual walkthrough copy.
- Include demo banner and reset/expiry information.

Acceptance:

- A first-time reviewer can identify a useful scenario without being coached by the owner.

#### P5-04 — Demo data concurrency and capacity test

Owner: QA Agent + Platform Agent.

- Verify session cap and throttling.
- Verify session isolation under concurrent demo sessions.
- Verify expired sessions are rejected and cleaned up.
- Estimate per-session database growth and set conservative cap.

Acceptance:

- Public demo load cannot create unbounded tenants/data.

### Phase 6 — Documentation and portfolio evidence

**Goal:** show the engineering work clearly and honestly.

#### P6-01 — README makeover

Owner: Docs Agent.

README sections:

1. Product overview and portfolio disclaimer.
2. Live demo link (only after launch).
3. Screenshots / short preview.
4. Core workflows.
5. Technology stack.
6. Architecture summary and diagram.
7. Local development setup.
8. Test commands and current verified results.
9. Demo accounts/session flow and safety restrictions.
10. Documentation map.
11. Limitations and future work.

Acceptance:

- A new reader understands the project in under two minutes.
- Local credentials are explicitly labelled as local-only.
- All public claims are current and verifiable.

#### P6-02 — Architecture and data-flow documentation

Owner: Docs Agent + Backend Agent.

Create/update:

- `docs/portfolio/architecture.md`
- `docs/portfolio/core-workflows.md`
- `docs/portfolio/integrations.md`
- `docs/portfolio/security-and-demo-safety.md`
- `docs/portfolio/deployment.md`

Include:

- System context and deployment diagrams.
- Monolith/module boundaries.
- Frontend → API → service → Drizzle → PostgreSQL request path.
- Key tables/relationships and tenant scoping.
- Inventory ledger and accounting posting concepts.
- Payment simulator sequence and idempotency.
- Background worker use cases actually present.
- Backup/restore and release process.

Acceptance:

- Diagrams reflect actual source and deployment, not target-state fiction.

#### P6-03 — Screenshots and recorded walkthrough

Owner: Docs Agent + Frontend Agent.

- Refresh screen captures using the repository's screen tooling if reliable.
- Cover landing, dashboard, inventory, procurement, manufacturing, sales, finance and Integration Lab.
- Record a short 3–5 minute walkthrough with narration or captions.
- Show one full business journey and at least one simulated integration failure/success path.
- Store the video publicly only after the owner approves the publishing destination.

Acceptance:

- Every capture is from the final deployed or release-candidate build.
- Video states that data and provider interactions are simulated.

### Phase 7 — VPS deployment and public access

**Goal:** deploy the verified application safely to the owner's VPS and make it available through the configured NetBird/reverse-proxy hostname.

#### P7-01 — Environment and process topology

Owner: Platform Agent.

First inspect actual VPS conditions and owner's existing proxy conventions. Do not assume domain names, service names, credentials or port allocations.

Target topology:

- Public DNS/hostname: owner-provided NetBird reverse-proxy hostname.
- Public HTTPS ingress: existing reverse proxy.
- Web: production static React build served by the existing proxy/static server or a small private web process.
- API: private Node/NestJS process.
- Worker: private process only if required by existing jobs.
- PostgreSQL: private/local-network service, not public.
- Redis: private/local-network service, not public.
- Logs/backups: persistent directories outside the source checkout.

Keep application deployment consistent with repository rules: Docker Compose is for local dependencies; do not introduce Kubernetes or a Docker-based production platform as part of this project. Use the simplest existing VPS process model (for example systemd services) after inspecting the host.

Acceptance:

- A written service/port/hostname map exists.
- Only the reverse proxy's necessary public entry point is exposed.
- DB, Redis, worker and management ports are private.

#### P7-02 — Production environment validation

Owner: Platform Agent + Backend Agent.

- Create a production env checklist; do not commit production `.env`.
- Generate unique strong session, cookie and webhook-signing secrets.
- Configure `NODE_ENV=production` and production config validation.
- Set exact public origin/CORS policy.
- Configure trusted proxy behavior carefully.
- Set demo-mode provider enforcement.
- Configure database/Redis credentials and least-privilege users.
- Set upload/storage limits if applicable.
- Disable local seed accounts/default passwords on public deployment.
- Configure timezone deliberately; demo business uses Asia/Dhaka but server logs can remain UTC if consistent.

Acceptance:

- Application refuses to start with insecure/missing production configuration.
- No real provider credential is required for the demo.

#### P7-03 — CI and release automation

Owner: Platform Agent + QA Agent.

CI should run, in dependency-aware order:

1. Frozen-lockfile install.
2. Formatting/lint.
3. Typecheck.
4. Unit tests.
5. Integration/API/E2E tests using isolated test database.
6. Contract tests.
7. Browser E2E for main flows where CI can run it reliably.
8. Build.
9. Dependency/security checks appropriate to current stack.

Deployment workflow should:

- Deploy only from a protected branch/tag after required checks pass.
- Use SSH or the owner's approved private connectivity path; store credentials only in GitHub Actions secrets or an approved secret store.
- Acquire a deployment lock.
- Create a timestamped release directory/artifact.
- Take/verify a database backup before migration when required by migration risk.
- Apply backward-compatible migrations.
- Restart/reload API and worker.
- Run readiness and smoke checks.
- Switch web assets/release symlink only after successful checks.
- Retain the previous application release for rollback.
- Report deployment SHA and result.

Do not automatically drop data or run an irreversible rollback migration. Database rollback is a restore/recovery operation and requires owner/operator approval.

Acceptance:

- CI proves the release candidate is buildable/tested.
- A failed health check prevents the release from being marked successful.
- Rollback procedure is documented and tested in staging or a safe rehearsal.

#### P7-04 — Reverse proxy and public hostname

Owner: Platform Agent; owner approves changes.

- Map the exact hostname supplied by the owner to the private web/API routes.
- Prefer same-origin API routing (`/api`) where compatible to simplify CORS/cookies.
- Preserve original host/protocol headers only from trusted proxy hops.
- Ensure websocket/streaming support only if actually needed.
- Add HTTPS, redirects and security headers.
- Add request/body size limits and sensible timeouts.
- Do not publish database, Redis, worker, SSH, NetBird management or admin ports.
- Verify public DNS/TLS and route behavior from an external network.

Acceptance:

- Landing page and demo are accessible on the agreed hostname over HTTPS.
- API is accessible only through intended public API route.
- Private services are not reachable externally.

#### P7-05 — Backup, restore and VPS operations

Owner: Platform Agent + QA Agent.

- Verify backup automation from actual source/worker code.
- Keep backups outside app release directory and outside Git.
- Set retention and disk-space alerts/thresholds.
- Test restore into a separate database.
- Verify post-restore migrations and core queries.
- Document log rotation, restart, deploy, rollback, restore and emergency disable steps.
- Add a simple way to disable interactive demo while retaining public landing page.

Acceptance:

- A restore has been executed and verified, not merely documented.
- Owner can disable public demo access without taking down the landing page.

### Phase 8 — Release candidate, launch and post-launch verification

**Goal:** publish a truthful, safe showcase and verify from outside the VPS.

#### P8-01 — Full release-candidate verification

Owner: Lead + QA Agent.

Run from clean checkout and again against staging/release candidate:

- lint.
- typecheck.
- unit tests.
- integration tests.
- API tests.
- API E2E tests.
- contract tests.
- browser E2E tests.
- production build.
- dependency/security checks.
- smoke tests for all public routes.
- cross-tenant and permission negative tests.
- integration simulator failure-path tests.
- concurrent demo-session tests.
- restore verification.

Acceptance:

- All required release checks pass.
- Any skipped test has a documented reason and compensating manual check.
- No known critical/high security blocker remains.

#### P8-02 — External visitor acceptance

Owner: Lead + QA Agent, run from a network outside the VPS.

Checklist:

- Landing page loads and renders without console errors.
- Primary demo CTA works.
- Demo session can be started.
- Role restrictions work.
- Core scenario can be completed.
- Payment simulator shows unmistakable simulation warning.
- A failed payment does not settle invoice.
- A successful payment settles exactly once.
- Demo expiry/cleanup behavior is verified.
- Mobile view is usable.
- Swagger policy is correct.
- No private ports or secret/config endpoints are reachable.
- Health and logs do not leak credentials.

Acceptance:

- A reviewer can complete the journey without owner intervention.

#### P8-03 — Public release and post-launch watch

Owner: Owner approves the public release; Lead executes.

- Tag the release and record commit SHA.
- Publish README/live links and screenshots.
- Publish walkthrough only after the owner approves.
- Monitor logs, resource usage, disk, database connections and demo-session count.
- Test the emergency disable-demo control.
- Record first post-launch fixes and known limitations.

Acceptance:

- Public repo and live demo agree on version and capability claims.
- No critical error appears during the initial smoke window.

---

## 9. Dependency map and parallelization

Recommended dependency graph:

```text
P0 Audit + Scope Lock
        |
        v
P1 Reproducibility + Security + Observability
        |
        +------------------------+
        |                        |
        v                        v
P2 Core Workflows           P3 UI/UX Makeover
        |                        |
        +------------+-----------+
                     |
                     v
             P4 Integration Lab
                     |
                     v
             P5 Interactive Demo
                     |
             +-------+-------+
             |               |
             v               v
       P6 Docs/Evidence   P7 VPS/CI Release
             |               |
             +-------+-------+
                     |
                     v
             P8 Release Acceptance
                     |
                     v
                PUBLIC LAUNCH
```

Parallel work allowed after P0 scope lock:

- P1-01 reproducibility can run alongside the design audit, but shared root config changes must be coordinated.
- P2 backend workflow fixes and P3 frontend UI work can run in parallel once contracts are stable.
- P4 backend simulator and frontend Integration Lab work can run in parallel after P4-01 contract approval.
- P6 docs can be drafted in parallel, but final screenshots/claims wait for verified implementation.
- P7 deployment preparation can run in parallel with feature work, but no live deployment until P8 gates.

Serial/non-parallel operations:

- Drizzle schema/migration chain changes must have one owner at a time.
- `packages/ui` design-token refactors must be coordinated with all frontend work.
- Root `AGENTS.md`, package scripts, pnpm lockfile and CI workflow changes should have one owner at a time.
- Public ingress activation, production migrations and database restore are operator-controlled gates.

---

## 10. Release gates

No phase should be declared complete based only on code generation or a passing build.

| Gate | Must be true before moving on |
|---|---|
| **G0 — Audit accepted** | Actual state, tests, core journey gaps and scope are recorded. |
| **G1 — Engineering baseline** | Clean setup/build/test path works; major security blockers fixed. |
| **G2 — Business correctness** | Core procure/manufacture/sell/finance scenarios pass at API and E2E level. |
| **G3 — UX ready** | Landing and app shell are coherent, responsive, accessible and free of dead controls. |
| **G4 — Integration ready** | Mock provider lifecycle, signatures, idempotency and finance effects are tested. |
| **G5 — Demo safe** | Visitor access is rate-limited, isolated, least-privilege and disposable. |
| **G6 — Deployment ready** | CI/CD, environment, proxy, backup, restore, health and rollback are verified. |
| **G7 — Public release** | External acceptance passes and owner approves public ingress activation. |

A failed gate sends the work back to the owning task. Do not hide failures by lowering coverage thresholds, disabling tests, widening permissions or marking specs Verified without required evidence.

---

## 11. Required repository deliverables

The lead agent should create/maintain this documentation structure (reuse existing docs where equivalent material already exists):

```text
docs/
  portfolio/
    MAKEOVER-AND-SHIP-PLAN.md
    task-status.md
    audit-report.md
    architecture.md
    core-workflows.md
    integration-simulator-spec.md
    integrations.md
    security-and-demo-safety.md
    deployment.md
    release-checklist.md
    known-limitations.md
```

The implementation should also leave behind, where relevant:

- Updated root `README.md`.
- Updated root `AGENTS.md` with the bounded portfolio execution exception.
- Updated SDD/spec index and specs for any meaningful behavior/schema changes.
- Reviewed Drizzle migrations.
- Automated tests for changed workflows.
- Updated demo seed and screen captures.
- CI workflow changes.
- Production process/deploy scripts and runbooks.
- Release notes and a verifiable deployed commit SHA.

Do not create empty documents just to match this tree. Create each document when its information is ready and keep one source of truth for each subject.

---

## 12. Definition of Done — whole project

ForgeERP is ready to be presented publicly only when all applicable boxes are checked:

### Product and presentation

- [ ] Landing page communicates the product in under two minutes.
- [ ] The app has a coherent visual system and responsive shell.
- [ ] No advertised button, route or capability is knowingly dead.
- [ ] Screenshots are real captures from the running application.
- [ ] Public claims match implemented and verified behavior.

### Business workflows

- [ ] Purchase order and goods receipt update traceable inventory correctly.
- [ ] BOM/work order execution consumes materials and creates finished goods correctly.
- [ ] Sales order reservation, delivery and invoicing are correct.
- [ ] Financial postings balance and reports reconcile to source records.
- [ ] Reversals, duplicate submissions and key failure states are tested.
- [ ] Tenant and role boundaries are tested at API level.

### Integration simulation

- [ ] Payment simulator is clearly labelled and cannot move real money.
- [ ] Success, pending, failure, invalid signature and duplicate callback are supported/tested.
- [ ] Duplicate callbacks cannot double-settle or double-post journals.
- [ ] SMS simulator exists only if it supports a real documented notification use case.
- [ ] Integration Lab is permission-protected and payloads are sanitized.

### Demo safety

- [ ] No real data or real provider credentials are used.
- [ ] Demo sessions are isolated or the documented safe fallback is applied.
- [ ] Rate limits and session capacity are configured.
- [ ] Demo expiry/reset is safe and tested.
- [ ] Public demo can be disabled independently of the landing page.

### Engineering quality

- [ ] Lint/typecheck/build pass.
- [ ] Required unit/integration/API/E2E/contract/browser tests pass.
- [ ] Quality/test counts in README are verified and current.
- [ ] Security checks have no unresolved critical/high blocker.
- [ ] Migrations are reviewed and applied through the release process.

### Deployment and operations

- [ ] Public hostname and reverse-proxy routing are verified externally.
- [ ] HTTPS is active.
- [ ] DB/Redis/worker/management ports are private.
- [ ] Production secrets are outside Git and rotated from defaults.
- [ ] Backup and restore have been executed and verified.
- [ ] Health checks, logs, resource limits and disk monitoring are in place.
- [ ] Deployment failure and rollback procedures are documented and rehearsed.

### Portfolio evidence

- [ ] README has the live demo and repository links.
- [ ] Architecture and workflow docs describe the actual code.
- [ ] Screenshots and short walkthrough are current.
- [ ] Known limitations and non-production disclaimer are visible.
- [ ] Release tag/SHA is recorded.

---

## 13. Risk register

| Risk | Impact | Mitigation / response |
|---|---|---|
| Documentation overstates implemented capability | Credibility loss | Audit code and tests first; remove unsupported claims. |
| UI makeover breaks business workflows | High | Shared design-system approach; browser regression tests. |
| Payment simulator creates incorrect accounting effects | Critical | Reuse finance service; transaction/idempotency tests; no direct ledger mutation. |
| Duplicate callbacks double-settle invoices | Critical | Unique provider event/idempotency constraints and concurrency tests. |
| Shared demo state is overwritten by visitors | High | Isolated time-limited demo tenant or documented read-only fallback. |
| Public demo abused or resource exhausted | High | Rate limits, active-session caps, expiry cleanup and emergency disable. |
| Tenant leakage | Critical | API-level organization scoping and negative tests. |
| Secrets committed or leaked in logs | Critical | Config validation, secret scanning, structured-log redaction, no env dumps. |
| VPS deployment interrupts service or corrupts data | High | Backup, compatible migrations, deploy lock, smoke checks and rollback plan. |
| Reverse proxy exposes internal services | Critical | Explicit route/port allowlist and external port scan/reachability verification. |
| Scope expands into another ERP product build | Medium/High | Prioritize existing workflow proof; reject low-value modules/features. |
| Agents conflict or overwrite work | Medium/High | One lead, isolated worktrees, task ownership and serial schema/config changes. |

---

## 14. Required status reporting format for agents

Every agent handoff must use this format:

```text
Task ID:
Status: Not started | In progress | Blocked | Implemented | Verified
Owner/agent:
Summary:
Files changed:
Behavior changed:
Database migrations:
Tests run (exact commands):
Results:
Tests not run and why:
Security/data-integrity considerations:
Known limitations:
Follow-up tasks:
Commit/PR:
```

The lead agent maintains `docs/portfolio/task-status.md` with each task's status, owner, branch/PR, dependency and evidence.

Status meanings:

- **Not started:** no work performed.
- **In progress:** work is underway; not ready to rely on.
- **Blocked:** cannot proceed safely or correctly; blocker stated.
- **Implemented:** code exists but required verification is incomplete.
- **Verified:** acceptance criteria and required tests pass; evidence is recorded.

Never use “done” as a substitute for the above distinctions.

---

## 15. Master agent kickoff prompt

Copy the following prompt when assigning this plan to an AI coding-agent orchestrator after the owner has chosen to start implementation:

> You are the lead engineering agent for ForgeERP. Read `AGENTS.md` and `docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md` completely before changing code. Your mission is to execute the bounded Portfolio Makeover, Completion & Public Showcase program, not to rewrite the application or expand the ERP scope.
>
> Start with Phase 0. Audit the real source tree, Git state, scripts, migrations, tests and running app. Do not infer implementation from README claims. Produce `docs/portfolio/audit-report.md` and `docs/portfolio/task-status.md` before assigning implementation agents.
>
> After the audit, execute phases and tasks in dependency order. You may delegate bounded tasks to specialist agents, but define file ownership and API/data contracts first. Keep one owner for schema/migrations, root config, CI and shared design tokens at a time. Use isolated branches/worktrees where available. The lead agent owns merges, scope, quality gates and integration.
>
> Preserve the approved architecture: NestJS modular monolith, React/Vite SPA, PostgreSQL/Drizzle, pnpm/Turborepo and existing shared UI system. Do not add microservices, Kubernetes, a second ORM, a new state-management library or unnecessary infrastructure. Reuse existing product specifications and operational work. Add focused specs/ADRs only when a real behavior or architecture decision requires them.
>
> Preserve all ERP integrity rules: decimal-safe money, explicit currency, transactional stock changes, traceable stock ledger, balanced and immutable posted accounting entries, idempotent commands, explicit document states and server-enforced tenant/role authorization.
>
> For the Integration Lab, implement mock-only payment behavior and only the messaging simulators justified by existing product workflows. A successful simulated callback must pass server-side validation and update finance through existing services. Duplicate or invalid callbacks must never double-settle or create duplicate journals. No real payment/SMS/email provider may be contacted in public demo mode.
>
> Make the public showcase polished and accurate. Do not fabricate customers, metrics, test results, testimonials or production-readiness claims. All screenshots must come from the real running app. The interactive demo must be least-privilege, rate-limited, disposable and tenant-isolated, or use the documented safe read-only fallback if isolation cannot be implemented safely.
>
> Implement and test locally first. Do not access or mutate the owner's VPS, activate DNS/public ingress, use production secrets, purchase services, run destructive database operations, or publish a public release without the owner's explicit approval. Prepare the deployment and report the exact owner inputs required.
>
> At every task boundary, update the task board and report exact files, commands and outcomes. Do not claim tests passed unless they were actually run. Do not silently skip failed checks. Stop on a material ambiguity involving data loss, security, money/accounting correctness or architecture; otherwise make the simplest consistent choice and record the assumption.
>
> Work through all phases to a verified release candidate. The final response must include the release checklist, test evidence, commit SHA, known limitations, deployment instructions and any remaining owner-only actions.

---

## 16. Owner-only inputs required before VPS deployment

Agents can prepare deployment artefacts without these values, but they must not guess them:

- Exact public hostname allocated by the NetBird reverse-proxy setup.
- Whether the proxy forwards to a private VPS address/port or uses another supported route.
- VPS operating system/version and available CPU/RAM/disk.
- Existing reverse-proxy software and its configuration ownership.
- Whether PostgreSQL and Redis already run on the VPS or should be installed as private services.
- Preferred deployment user and approved SSH/private connectivity method.
- GitHub Actions deployment credential mechanism.
- Backup destination and retention requirement.
- Public release approval and demo activation approval.

Do not put secrets or private host details in this plan or public documentation. Store them only in the approved secret manager/environment.

---

## 17. Final product positioning

Use this positioning consistently across landing page, README, video and portfolio case study:

**ForgeERP — Manufacturing & Business Operations Platform**

A manufacturing-first ERP portfolio project connecting procurement, inventory, production, sales and finance in a unified full-stack application. Built with a modular NestJS backend, React frontend and PostgreSQL data layer, with an interactive fictional-business demo and simulated external integrations.

Suggested portfolio summary:

> I designed and built ForgeERP as an end-to-end full-stack engineering project. It demonstrates business-domain modelling, multi-tenant authorization, transactional inventory and accounting workflows, a modern React application, API design, background processing, integration simulation, automated testing and self-hosted deployment. The public instance uses fictional data and mock external providers for demonstration only.

This description is the target narrative. Publish only the specific capabilities that have passed the release gates above.


