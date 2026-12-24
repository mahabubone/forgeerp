# DEMO-001 — Isolated demo sessions and role presets

> **Module:** Demo provisioning (portfolio program)  
> **Status:** Verified  
> **Priority:** Portfolio program (P5)  
> **Owner:** Lead engineering agent (Portfolio Program)  
> **Created/Verified:** 2026-12-24  
> **Related:** `docs/portfolio/security-and-demo-safety.md`, ADR 0003

---

## 1. Summary

Give anonymous visitors a safe, interactive ForgeERP demo without shared credentials, public registration, or access to non-demo organizations. Each visitor gets an isolated, time-limited, seeded Northstar-style workspace and can switch between least-privilege role presets.

## 2. Business rules

- `POST /api/v1/demo/start` is public but rate-limited (10 requests / 15 minutes per IP) and refuses new workspaces when the global active cap (`DEMO_MAX_ACTIVE_SESSIONS`, default 10) or per-IP active cap (`DEMO_MAX_ACTIVE_PER_IP`, default 2) is reached.
- Each session provisions a fresh organization (`DEMO-*`), a dedicated `demo-*@demo.invalid` user, starter roles, a least-privilege initial role preset, the shared Northstar seed template, a `demo_workspaces` row, and a time-limited session (default 60 minutes).
- Role presets: Executive / Viewer, Warehouse, Production, Sales, Demo Administrator. Demo Administrator has workflow + Integration Lab permissions (`finance.view`, `finance.post`) but no `org.manage`, `user.manage`, `role.manage` or `finance.reverse`.
- Role switching (`POST /demo/role`) is server-authorized and limited to the active demo session's own user/organization.
- Ending a demo session (`POST /demo/end`) immediately revokes the session and tears down its demo workspace/organization and anonymizes its demo user, preserving append-only audit rows.
- Expired workspaces are cleaned up idempotently (opportunistically on start and hourly via the existing BullMQ worker). Non-demo organizations are never touched; direct DB assertions prove this.
- Demo data is fictional only; the UI shows a persistent “Portfolio demo — fictional data…” banner and the Integration Lab shows “SIMULATED PAYMENT — NO REAL MONEY MOVES”.

## 3. Data model

- `demo_workspaces` (organization reference, status, hashed creator IP, expiry, cleanup timestamp).
- `demo_sessions` (workspace, user, role preset, session token hash, expiry, revocation).
- `demo_cleanup_markers` — transient registry used only by the append-only audit trigger during demo teardown.
- Migrations `0028`–`0033`; teardown uses the reviewed `cleanup_demo_organization(uuid)` SQL function (FK-safe delete order) and anonymizes the user instead of deleting audit references.

## 4. Verification evidence

| Level | Test | Result |
|---|---|---|
| Unit | `src/modules/demo/role-presets.spec.ts`, `src/common/rate-limit.spec.ts`, `src/common/config-validation.spec.ts` | Pass |
| Integration | `test/integration/seed-template.int.spec.ts` (seed twice is idempotent) | Pass |
| API | `test/api/demo.api.spec.ts` (status, provisioning, concurrent isolation, server-enforced role presets, immediate teardown, global cap, per-IP cap, cleanup preserving non-demo orgs, idempotent cleanup) | Pass |
| E2E | `apps/web/e2e/portfolio-demo.spec.ts`, `apps/web/e2e/integration-lab.spec.ts`, accessibility checks for `/`, `/features`, `/architecture`, `/demo` | Pass |
| Worker | `node apps/api/dist/worker/main.js` startup smoke; hourly `demo-cleanup` scheduler | Pass |
