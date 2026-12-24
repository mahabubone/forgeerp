# ForgeERP — Agent Instructions

These instructions apply to the entire ForgeERP repository. Follow them when planning, implementing, reviewing, or documenting changes.

## 1. Product Context

ForgeERP is a manufacturing-first ERP and business operations platform. Its core workflows connect:

- Organization, users, roles, and access control
- Product catalog and business partners
- Sales and customer fulfillment
- Procurement and supplier receiving
- Inventory and warehouses
- Manufacturing, bills of materials, and work orders
- Accounting and finance
- Reporting and notifications

The product should demonstrate sound business workflows and dependable data integrity. Do not optimize for feature count or architectural sophistication at the expense of a complete, correct product.

Before implementing a meaningful product feature, consult the relevant product documentation:

- `docs/product-specs.md` — product scope, requirements, business rules, and acceptance criteria
- `docs/product-blueprint.md` — product structure, navigation, screens, and user journeys
- `docs/sdd/README.md` — the specification-driven development process
- `docs/sdd/workflow.md` — the expected specification-to-verification workflow
- `docs/sdd/specification-standards.md` — standards for writing and updating specifications

Read the relevant sections, not every document indiscriminately. If a referenced file does not exist in the working tree, inspect the available documentation and report the gap instead of pretending it was read.

## 2. Non-Negotiable Architecture Baseline

ForgeERP is a **practical modular monolith**.

- One NestJS backend application.
- One React single-page application.
- One PostgreSQL database.
- REST API between frontend and backend.
- Drizzle ORM for PostgreSQL access and migrations.
- Logical business feature modules inside the monolith.
- Direct NestJS dependency injection for communication between modules when needed.
- A pnpm + Turborepo workspace.
- A shared, customized shadcn-based UI system.

Keep the architecture understandable to a small team. Introduce a pattern or abstraction only when it solves a current, concrete problem.

### Approved stack

**Workspace and tooling**

- pnpm workspaces
- Turborepo
- TypeScript

**Backend**

- NestJS
- REST API
- Drizzle ORM
- PostgreSQL

**Frontend**

- React + Vite
- TanStack Router
- TanStack Query
- TanStack Table
- TanStack Form
- Tailwind CSS
- Customized shadcn/ui with Radix primitives where appropriate

**Local development**

- Docker Compose for local external dependencies and development substitutes only, such as PostgreSQL or a local email catcher.

Use the versions and conventions already established in the repository. Do not upgrade major dependencies or replace tools without a clear need and an explicit plan.

### Explicitly out of scope by default

Do not introduce these unless a real, approved product requirement justifies them:

- Microservices or distributed services
- Kubernetes, pods, service mesh, or container orchestration
- Dockerized application deployment as a scaling strategy
- Separate databases per module
- CQRS frameworks or separate read/write infrastructures
- Event buses, saga frameworks, or transactional outbox infrastructure
- Repository, unit-of-work, ports-and-adapters, or domain layers everywhere
- Redis, BullMQ, or a separate worker application before a feature needs them — **exception:** [`docs/architecture/adr/0001-background-jobs-redis-bullmq.md`](./docs/architecture/adr/0001-background-jobs-redis-bullmq.md) approves a bounded Redis + BullMQ + worker exception for explicitly specified background jobs; each job still needs a spec and slice-scoped consent. Caching/hot-store, event buses, outbox, and CQRS remain out of scope.
- Premature caching, sharding, or horizontal-scaling machinery
- Multiple competing form, state, validation, or data-fetching libraries

Docker is a local development convenience. Run the application processes using the repository's pnpm scripts unless the project documentation says otherwise.

## 3. General Agent Working Rules

1. **Inspect before editing.** Check the repository structure, nearby code, package scripts, existing patterns, and current Git changes before making changes.
2. **Preserve existing work.** Do not overwrite, reset, or reformat unrelated user changes. Never run destructive Git commands unless explicitly requested.
3. **Follow the codebase.** Prefer an established local convention over introducing a new convention. If the repository is still a scaffold, use the architecture baseline in this file.
4. **Make focused changes.** Implement the smallest coherent change that satisfies the requirement. Avoid unrelated cleanup and speculative abstractions.
5. **Trace the workflow.** For an ERP feature, consider its UI, REST endpoint, authorization, persistence, business rules, failure states, audit needs, and tests—not just the happy-path screen.
6. **Be explicit about uncertainty.** Do not invent requirements, scripts, schemas, existing behavior, or completed test results. Record unresolved product decisions as open questions.
7. **Update documentation.** When behavior, requirements, API contracts, database structure, or development conventions change, update the relevant documentation in the same change.
8. **Explain meaningful trade-offs.** For decisions that affect module boundaries, data integrity, permissions, or long-term maintenance, briefly record the reasoning. Use an ADR only for a meaningful architectural decision, not every small implementation choice.
9. **Wait for confirmation before implementing.** Every sprint or feature must be planned and specified in `docs/` and explicitly confirmed by the user first. Implementation consent is scoped to that slice; do not start the next sprint or expand scope without a new confirmation. See `docs/sdd/sprint-plan.md` and `docs/sdd/workflow.md` §3.
   - **Bounded Portfolio Program exception:** When the owner explicitly instructs agents to execute the named "Portfolio Makeover, Completion & Public Showcase" program in [`docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md`](./docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md), that instruction authorizes the bounded tasks and phases in that plan as **one program**, executed in dependency order without requesting new approval after every task or phase. This exception does **not** authorize scope expansion, a new architecture, or weakening any safety rule in this file. Human approval remains mandatory for DNS changes, public ingress activation, production secrets, paid services, third-party provider credentials, destructive data operations, database reset/drop, irreversible migrations on deployed data, public release announcements, or any materially changed scope. Agents must pause and explain blockers where a task cannot be completed safely from available repository/environment information.

Do not ask the user to repeat information already established in the repository or project documentation. When a minor detail is unspecified, choose the simplest consistent option and note the assumption.

## 4. Specification-Driven Development

Treat product specifications and acceptance criteria as the source of truth for product behavior.

For a feature or substantial change:

1. Locate the relevant product and module specification.
2. Check whether the requested behavior is already covered.
3. If needed, update or create the feature specification before implementation.
4. Identify affected screens, modules, data, permissions, and workflows.
5. Break the work into small implementation tasks.
6. Implement the vertical slice using existing project patterns.
7. Add or update tests for the acceptance criteria and important failure cases.
8. Update API, database, and user-facing documentation as applicable.
9. Run the most relevant verification commands and report their actual results.

A feature may enter implementation only after the user has explicitly confirmed its specification and given consent for that implementation slice. Record that consent in `docs/sdd/sprint-plan.md`. Consent for one sprint does not authorize the next.

Do not create ceremony for tiny changes. A typo or isolated styling correction does not need a new feature specification. For changes that alter business behavior or persisted data, specification and test updates are expected.

A feature is not complete merely because its UI renders or its endpoint returns success. It must satisfy the relevant business rules and acceptance criteria.

## 5. Backend Conventions — NestJS

### Default request flow

Use the straightforward flow:

`HTTP Controller → Service → Drizzle`

- **Controllers** handle HTTP concerns: route definitions, request DTOs, response status, and delegation.
- **Services** own application workflows and business rules.
- **Drizzle** handles database queries and transactions.
- Add a focused data-access or repository file only when query complexity, reuse, or testability genuinely benefits from it.

Do not put substantial business logic in controllers. Do not create an interface and implementation pair for every service or query without a real need.

### NestJS modules

Organize backend code by business capability, such as `auth`, `organizations`, `catalog`, `customers`, `suppliers`, `sales`, `procurement`, `inventory`, `manufacturing`, `finance`, and `reports`.

- Keep a feature's controller, service, DTOs, and local types close together.
- Export only providers that other modules genuinely need.
- Import the owning NestJS module when another feature needs its service.
- Avoid circular module dependencies. If two features depend on each other, reconsider ownership or extract the genuinely shared operation into an appropriately named module/service.
- Do not create generic `shared` or `core` modules as dumping grounds.

### REST API

- Use resource-oriented REST endpoints and explicit action endpoints for business state transitions.
- Follow the API versioning and URL conventions already present; use `/api/v1` for new endpoints if no convention exists.
- Validate all external input at the API boundary.
- Use consistent status codes and structured error responses.
- Document endpoints through the project's OpenAPI/Swagger setup.
- Keep response shapes and pagination conventions consistent with the existing API.
- Never expose database rows blindly when the API needs a deliberate response shape.
- Do not let generic PATCH endpoints bypass approval, posting, cancellation, or other business workflows.

### Database and Drizzle

- Use Drizzle for application database access. Do not add another ORM or query builder without approval.
- Keep schema definitions and relations in the established database/schema location. Do not reorganize schema ownership just for theoretical modular purity.
- Use migrations for every persisted schema change. Review generated SQL before applying or committing it.
- Do not edit a deployed database manually as a substitute for a migration.
- Keep queries scoped to the authenticated organization where the data is tenant-owned.
- Add appropriate unique constraints, foreign keys within the chosen schema design, check constraints, and indexes for real invariants and access patterns.
- Use database transactions for multi-step operations that must succeed or fail together.
- Pass the transaction handle through every database operation participating in a transaction; do not accidentally issue part of the workflow through the global database connection.
- Keep transactions short and avoid network calls inside them.
- Prefer database-enforced integrity over application-only checks when practical.

### ERP data integrity rules

These rules are critical even though the architecture is intentionally simple:

- Never use JavaScript floating-point arithmetic for money. Use PostgreSQL `numeric` and a decimal-safe calculation approach.
- Store currency explicitly where monetary values are persisted. Do not assume every organization uses the same currency.
- Do not silently mutate posted invoices, journal entries, or other finalized financial documents. Use a documented correction, reversal, or adjustment workflow.
- Inventory changes must be traceable through stock movements or ledger records. Do not treat a single editable quantity field as the complete stock history.
- Distinguish on-hand, reserved, and available stock where the workflow requires it.
- Protect stock reservation and deduction from concurrent requests using database transactions, locks, or conditional updates appropriate to the query.
- Prevent duplicate processing of sensitive commands where retries or double submission could create duplicate stock or financial effects.
- Model document state transitions explicitly. Do not allow arbitrary status strings or unrestricted status updates.
- Preserve source-document references so users can trace financial and inventory effects back to the originating business document.

## 6. Multi-Tenancy and Authorization

ForgeERP supports multiple organizations in the same application and database.

- Resolve the active organization from authenticated membership/session context.
- Never trust a client-supplied `organizationId` as proof of access.
- Verify the user's membership and required permissions on every protected operation.
- Apply organization scoping to reads, updates, deletes, exports, and background work—not only list endpoints.
- Use simple role-based permissions and organization/business scopes. Do not introduce a general-purpose ABAC/ReBAC framework without a specific requirement.
- Keep frontend permission checks for presentation only; backend authorization is authoritative.
- Do not leak whether another organization's resource exists through error messages.
- Add tests proving that a user cannot access or mutate another organization's records.

## 7. Frontend Conventions — React and TanStack

Organize the frontend by business feature. Keep route definitions and feature UI close to the feature they represent while following the existing application structure.

Use each tool for its intended responsibility:

- **TanStack Router:** routing, route layouts, route parameters, search parameters, and route-level loading boundaries.
- **TanStack Query:** remote/server state, caching, mutations, and query invalidation.
- **TanStack Table:** complex data tables, sorting, filtering, selection, and pagination UI.
- **TanStack Form:** forms and form state where it is already adopted.
- **React state:** local, short-lived UI state.

Avoid duplicating server data in a second global client store. Keep filter, search, and pagination state in the URL when it improves shareability and navigation consistency.

### UI system

The customized shadcn/ui system is the shared design foundation for every application surface.

- Reuse the shared UI package and design tokens where present.
- Build reusable primitives and patterns in the shared UI package only when they are useful across features.
- Keep business-specific compositions inside their feature.
- Maintain consistent typography, colors, spacing, borders, radii, shadows, density, and interaction states.
- Prefer theme tokens and semantic component variants over one-off arbitrary values.
- Do not copy and independently modify the same shared component in multiple features.
- Preserve accessibility: keyboard support, visible focus, semantic labels, dialog behavior, and sufficient contrast.
- Include loading, empty, error, disabled, and success states where relevant.
- Use confirmation for destructive or irreversible actions.
- Do not communicate a successful posting, payment, receipt, or stock change until the API confirms it.

ERP screens are data-dense. Optimize tables and forms for clarity and efficient daily use rather than decorative dashboard styling.

## 8. Testing and Verification

Follow **test-driven progressive development** as defined in `docs/sdd/testing-strategy.md`. Write the failing test before the implementation, then progress through levels in order: unit → integration → API → E2E. Do not skip lower levels because a higher one exists.

- Unit-test calculations, validations, state transitions, and business rules (`pnpm test:unit`).
- Integration-test Drizzle queries, constraints, transactions, and organization scoping against the dedicated PostgreSQL test database (`pnpm test:integration`).
- Test API validation, authorization, response shapes, and error cases (`pnpm test:api`).
- Add frontend tests for important interactions and form behavior.
- Use end-to-end tests for each sprint's main workflow and critical cross-module scenarios (`pnpm test:e2e`).
- Mark a spec `Verified` only when all required levels pass; `Implemented` means code exists but test levels are still missing.

Prioritize tests for:

- Tenant isolation and permission boundaries
- Inventory availability, reservations, transfers, and concurrent stock changes
- Purchase receipt and production material movements
- Sales fulfillment and invoicing
- Double-entry journal balancing and posting restrictions
- Reversals and duplicate-submit protection

Before finishing a change:

1. Inspect the root `package.json` and relevant workspace package scripts.
2. Run the narrowest useful tests first.
3. Run relevant type checks and lint commands.
4. Run the affected app/package build when practical.
5. Report commands that were not run and why.

Use pnpm. Do not invent script names. Do not claim tests passed unless they were actually executed and passed.

## 9. Workspace and Dependency Management

- Use pnpm for package installation and scripts.
- Respect the workspace layout and Turborepo task configuration.
- Keep dependencies in the package that uses them; use workspace packages for genuinely shared code.
- Do not add a dependency for functionality already provided by the current stack or a small local helper.
- Avoid duplicate libraries that solve the same problem.
- Keep the lockfile in sync with manifest changes.
- Do not edit generated files or generated API clients manually unless the generation workflow explicitly requires it.
- Check package scripts and conventions before changing workspace configuration.

## 10. Docker and Local Development

Docker Compose is only for local external dependencies and development substitutes.

- Keep application development servers running through pnpm scripts unless explicitly required otherwise.
- Add a Compose service only for a concrete local dependency, such as PostgreSQL or an email testing service.
- Do not add application containers, Kubernetes manifests, pods, or production orchestration as part of ordinary feature work.
- Provide sensible local defaults and document required environment variables.
- Never commit real credentials, secrets, personal data, or production connection strings.
- Keep `.env.example` safe and free of real secrets.

## 11. Documentation and Change Hygiene

When relevant, update:

- Product requirements in `docs/product-specs.md`
- Product journeys and screen definitions in `docs/product-blueprint.md`
- Major implementation plan and consent record in `docs/sdd/sprint-plan.md`
- Feature specifications in `docs/sdd/specs/` (all P0 specs S1–S8 Verified)
- API/OpenAPI documentation
- Database documentation and migration notes
- Setup and development instructions in `README.md` or `docs/`

Keep documentation factual and aligned with the implementation. Do not document aspirational behavior as if it already exists.

Keep pull-request-sized changes focused. Summaries should state:

- What changed
- Why it changed
- Important files or modules affected
- Database or API impact
- Tests and checks actually run
- Known limitations or follow-up work

## 12. Definition of Done

A change is done when all applicable conditions are met:

- It satisfies the relevant product specification and acceptance criteria.
- Business logic is in the appropriate feature service/module.
- Authorization and organization scoping are enforced server-side.
- Data integrity and transaction boundaries are handled.
- UI follows the shared design system and includes relevant states.
- Tests are added first and cover the required levels: unit, integration, API, and E2E where applicable.
- Database migrations and API documentation are updated when needed.
- Relevant type checks, tests, linting, and builds pass—or unrun checks are clearly disclosed.
- No unrelated files or user changes were overwritten.

**Default decision rule:** choose the simplest maintainable solution that preserves business correctness and fits the established ForgeERP stack. Do not build infrastructure for hypothetical future scale.
