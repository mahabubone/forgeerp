# SDD Workflow

> Lightweight process for turning ForgeERP product requirements into verified working features.

## 1. Workflow overview

ForgeERP uses a small specification-first loop. The purpose is to reduce ambiguity and prevent incomplete business workflows—not to create a process-heavy approval system.

```text
Understand → Specify → Review → Approve → Implement → Verify → Maintain
```

Each meaningful feature should have one current specification. A specification may cover a complete user workflow or a cohesive slice of a larger module.

## 2. Step-by-step process

### Step 1 — Understand the product intent

Before writing a feature spec:

- Read the related product requirements in `docs/product-specs.md`.
- Read the relevant product journey or screen blueprint in `docs/product-blueprint.md`.
- Identify the user problem and the outcome the feature should provide.
- Confirm whether the feature is in the current release scope.
- Check whether an existing feature spec already covers the behavior.

Do not create a second specification for the same behavior simply because implementation touches another layer.

### Step 2 — Define a small implementation slice

Prefer an end-to-end slice that delivers a usable business outcome.

Good examples:

- Create and maintain a product with its unit of measure.
- Receive goods against an approved purchase order.
- Reserve available stock for a confirmed sales order.
- Record actual material consumption against a work order.

Avoid slices that only deliver disconnected infrastructure or half a workflow unless the foundation itself is the agreed milestone.

### Step 3 — Write the feature specification

Use `feature-spec-template.md` (in `docs/sdd/`).

At minimum, document:

- Actors and preconditions.
- Main user flow.
- Business rules.
- Validations and important failure cases.
- Permissions and organization scope.
- Acceptance criteria.
- Explicit exclusions.

Add lifecycle states, data impacts, UI details, or API behavior where they matter to the feature.

### Step 4 — Review and resolve ambiguity

Review the specification for:

- Contradictions with the product specification or blueprint.
- Missing actors or preconditions.
- Unclear terms or ambiguous status changes.
- Missing validation and failure behavior.
- Missing permissions or data scope.
- Unclear side effects on inventory, sales, procurement, manufacturing, or finance.
- Acceptance criteria that cannot be objectively checked.

Record unresolved questions in the spec. Do not hide assumptions in implementation code.

### Step 5 — Approve the scope

Set the status to `Approved` **only after the user has explicitly confirmed the specification**. The user's confirmation and consent to implement are recorded in [`sprint-plan.md`](./sprint-plan.md) §6. Do not self-approve a spec.

Approval does not mean every technical detail is predetermined. Developers can choose straightforward implementation details consistent with the approved architecture and coding conventions. A change to business behavior or scope must be reflected in the spec and returned to the user for confirmation.

### Step 6 — Break work into implementation tasks

Use `implementation-task-template.md` (in `docs/sdd/`) for tasks that need tracking.

Tasks may cover:

- Database schema and migration.
- NestJS service/controller behavior.
- REST request and response validation.
- React route and page behavior.
- Shared UI components.
- Automated tests.

Keep tasks small, but preserve the feature as the unit of acceptance. A task being complete does not mean the overall feature is verified.

### Step 7 — Implement against the spec

Use the agreed stack and keep implementation simple:

- NestJS feature modules and services.
- REST controllers and DTO validation.
- Drizzle ORM and PostgreSQL.
- Explicit database transactions for multi-step operations that must succeed or fail together.
- React feature pages and components.
- TanStack Query for server state and mutations.
- TanStack Router for application routes.
- Customized shadcn-based shared UI components.

Avoid adding a new framework, service, queue, event system, or abstraction unless a real requirement calls for it.

### Step 8 — Verify behavior

Verify the feature against its acceptance criteria using **progressive test-driven development** as defined in [`testing-strategy.md`](./testing-strategy.md). Tests are written first and progress in order:

1. **Unit** — business calculations, rules, validation, and state transitions.
2. **Integration** — Drizzle queries, constraints, transactions, and tenant isolation against the dedicated test database.
3. **API** — validation, authorization, response shape, status codes, and field projection.
4. **E2E** — the sprint's main workflow across modules and entry points, plus critical cross-module scenarios.
5. Frontend interaction tests and manual UX checks for usability and consistency.

Do not skip a lower level because a higher one exists. Test negative paths as well as the successful path. For important ERP operations, confirm that a failed operation does not leave partial or inconsistent data. Record the commands run and their results in the spec's completion record.

### Step 9 — Update and close

When verification passes:

- Update the feature status to `Verified`.
- Record any approved deviations or deferred items.
- Add links to relevant implementation or test locations where useful.
- Update the product spec or blueprint if the change affects product-level scope or user experience.
- Update `spec-index.md`.

If implementation reveals a genuine requirement gap, revise the feature spec before treating the changed behavior as final.

## 3. User confirmation and consent gate (mandatory)

ForgeERP work proceeds one sprint or feature slice at a time. **No implementation may start until all of the following are true:**

- [ ] The major implementation plan in [`sprint-plan.md`](./sprint-plan.md) is reviewed and confirmed by the user.
- [ ] Every feature spec required by that slice is written under `docs/sdd/specs/` and explicitly approved by the user.
- [ ] Open questions are resolved or explicitly accepted as non-blocking.
- [ ] The user has given explicit consent to implement that slice, recorded in `sprint-plan.md` §6.

Consent rules:

- Consent is **slice-scoped**. It covers only the named sprint or feature.
- Consent for one sprint does not authorize the next sprint, added features, or changed scope.
- Report verification results before requesting consent for the following slice.
- If implementation reveals a material gap, stop and return to Step 4 with a change proposal. Obtain fresh confirmation and consent before continuing.

This gate applies to every sprint, including foundation work. A minor clarification that does not change behavior may be logged in the spec decision log, but it must be reported to the user.

## 4. Definition of Ready

A feature is ready for implementation when:

- [ ] Its user problem and expected outcome are clear.
- [ ] It is within the agreed product/release scope.
- [ ] Actors and preconditions are identified.
- [ ] The main workflow is documented.
- [ ] Important business rules and validations are documented.
- [ ] Required permissions and organization scope are understood.
- [ ] Important side effects and data changes are identified.
- [ ] Acceptance criteria are testable.
- [ ] Explicit exclusions are recorded.
- [ ] Blocking questions are resolved or clearly marked as non-blocking assumptions.

A feature does not need a detailed technical design for every class or function to be ready.

## 5. Definition of Done

A feature is done when:

- [ ] Implementation matches the approved behavior.
- [ ] Relevant database changes and migrations are included.
- [ ] Server-side validation and authorization are implemented.
- [ ] Important business operations use appropriate database transactions.
- [ ] Frontend loading, success, empty, and error states are handled where relevant.
- [ ] Unit, integration, API, and E2E suites required by `testing-strategy.md` were written first and pass.
- [ ] Acceptance criteria have been checked.
- [ ] No known critical data-integrity or access-control defect remains.
- [ ] Documentation is updated where behavior or scope changed.
- [ ] The feature spec is marked `Verified`.

Choose E2E depth based on business risk, but every sprint's main workflow and every critical cross-module scenario must be covered by automated tests. See [`testing-strategy.md`](./testing-strategy.md) for the required levels and commands.

## 6. Change handling during implementation

If a developer discovers that the spec is incomplete:

1. Stop and identify the unclear behavior.
2. Decide whether it is a minor clarification or a material product change.
3. For a minor clarification, update the relevant spec section and note the decision.
4. For a material change, use `change-proposal-template.md` (in `docs/sdd/`).
5. Review any impact on existing behavior, data, permissions, reports, and tests.
6. Update acceptance criteria before implementation continues.

Never silently change a posted-document rule, inventory calculation, financial posting rule, or permission boundary.

## 7. Keep the process proportional

Use a full feature spec for meaningful business capabilities and workflows. Use a small task note for minor UI polish, copy changes, refactoring that preserves behavior, or isolated defect fixes with obvious expected behavior.

The standard exists to clarify work—not to make a one-line change require a multi-page document.
