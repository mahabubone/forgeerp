# ForgeERP — Technical Architecture Baseline v1.1

## Architectural Philosophy

ForgeERP uses a practical modular monolith built with NestJS, React, Drizzle ORM, and PostgreSQL.

The architecture prioritizes:

- Product delivery.
- Clear business feature boundaries.
- Maintainable code.
- Database integrity.
- Consistent UI/UX.
- Testability.
- Straightforward local development.

The system is not designed around hypothetical distributed deployment requirements.

**Approved exception (ADR 0001):** Redis + BullMQ with a separate worker process are approved for explicitly specified background jobs (currently stale-session cleanup). Caching/hot-store, event buses, outbox, and CQRS remain out of scope. See [`architecture/adr/0001-background-jobs-redis-bullmq.md`](./architecture/adr/0001-background-jobs-redis-bullmq.md).

## Approved Technology Stack

### Frontend

- React
- Vite
- TypeScript
- TanStack Router
- TanStack Query
- TanStack Table
- TanStack Form
- Tailwind CSS
- shadcn/ui
- Radix UI

### Backend

- NestJS
- TypeScript
- REST API
- Drizzle ORM
- PostgreSQL
- NestJS validation and dependency injection
- Swagger / OpenAPI documentation

### Workspace

- pnpm
- Turborepo
- Monorepo
- Shared UI package
- Shared development configuration

### Infrastructure

- Docker Compose for local dependencies
- PostgreSQL
- Mailpit when needed
- Redis only when justified
- GitHub Actions for CI

## Architectural Decisions

1. Use one NestJS application.
2. Use one React SPA.
3. Use one PostgreSQL database.
4. Organize backend code into logical feature modules.
5. Organize frontend code into business features.
6. Use direct NestJS service injection between modules.
7. Use Drizzle ORM for persistence.
8. Use explicit database transactions for critical workflows.
9. Use REST endpoints for all frontend/backend communication.
10. Maintain a shared customized shadcn-based UI system.
11. Avoid unnecessary repository and domain abstraction layers.
12. Keep Docker limited to local infrastructure dependencies.

## Backend Development Pattern

Controller → Service → Drizzle ORM

Feature modules own their business logic.

Shared utilities belong in common infrastructure only when genuinely reusable.

Database transactions are required for critical operations such as:

- Inventory reservation.
- Goods receipt posting.
- Stock transfers.
- Production material consumption.
- Sales fulfillment.
- Financial journal posting.

## Frontend Development Pattern

Route → Feature Page → Feature Components → TanStack Query → REST API

Use:

- TanStack Query for server state.
- TanStack Router for routing.
- TanStack Table for data-heavy interfaces.
- TanStack Form for complex forms.
- shadcn/ui for reusable primitives.

## UI Design Standard

All application surfaces must follow a unified customized design system.

Shared design tokens must govern:

- Colors.
- Typography.
- Spacing.
- Radius.
- Shadows.
- Borders.
- Component sizes.
- Focus states.
- Interactive states.

Business modules must not independently invent their own visual styles.

## Infrastructure Constraints

No requirement for:

- Kubernetes.
- Pods.
- Microservices.
- Distributed databases.
- Service mesh.
- Distributed event infrastructure.
- Containerized application deployment.

Docker Compose is a local development convenience, not the production architecture.

## Engineering Priority

Product correctness > Maintainability > Developer experience > Performance optimization > Hypothetical scalability.

All future technical specifications must adhere to this baseline unless a documented product requirement justifies changing a decision.
