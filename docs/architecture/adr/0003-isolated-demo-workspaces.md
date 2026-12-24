# ADR 0003 — Isolated time-limited demo workspaces

> **Status:** Accepted — Portfolio Program (owner-authorized batch execution, 2026-12-24)  
> **Date:** 2026-12-24  
> **Related:** `docs/sdd/specs/demo/DEMO-001-isolated-demo-sessions.md`, `docs/portfolio/security-and-demo-safety.md`

## Context

Public visitors need an interactive demo without exposing shared credentials, non-demo data, or an unsafe shared-write workspace. The existing schema already models multi-tenant organizations, memberships, roles, and tenant-owned rows with organization foreign keys.

## Decision

Provision a fresh, disposable organization and demo user per visitor session:

- `demo_workspaces` + `demo_sessions` tables (migration 0028) record workspace ownership, role preset, expiry, and hashed creator IP;
- the shared `seedNorthstarOrganization` template seeds the fictional business;
- least-privilege role presets are created within each demo organization; role switching is server-authorized;
- global and per-IP active caps plus per-IP rate limiting bound resource use;
- immediate end-of-session teardown and hourly expiry cleanup call a reviewed SQL function `cleanup_demo_organization(uuid)` that deletes tenant rows in FK-safe order;
- append-only `audit_logs` are preserved: a narrow trigger exception (migrations 0029, 0033) permits only foreign-key `organization_id`/`actor_id` nulling for organizations explicitly marked in `demo_cleanup_markers` during teardown; demo users are anonymized rather than deleted.

## Consequences

- Positive: strong isolation, no shared write state, no risk to non-demo organizations, provable negative tests.
- Negative: additional tables, trigger exception, and cleanup code to maintain; demo users remain in `users` (anonymized) to preserve append-only audit references.
- Constraints: cleanup must only reference organizations linked to `demo_workspaces`; non-demo organizations and audit history are never deleted or mutated.
