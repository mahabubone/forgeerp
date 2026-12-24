# ADR 0005 — Free-tier cloud topology with ESS simulators, external Redis and Brevo SMTP

> **Status:** Accepted — owner-directed cloud portfolio plan  
> **Date:** 2026-12-24  
> **Supersedes deployment scope only:** replaces the earlier “local/VPS later” deployment assumption for the public portfolio release. Application architecture baseline (NestJS modular monolith, React SPA, PostgreSQL/Drizzle, pnpm/Turborepo, shared UI) is unchanged.

## Context

The owner directed that ForgeERP be prepared for an all-free-tier public production demo using Render (API), Neon (PostgreSQL), Netlify (web), the ESS external mock simulator server (`https://ess.mrmeaow.workers.dev`) for payment/SMS, and Brevo SMTP for real transactional email. The owner chose to allow Brevo SMTP inside the cloud demo, to integrate both PayStation and GotiSMS, and to use external free Redis with a worker.

## Decision

1. **Web:** Netlify free static build of `apps/web`; `netlify.toml` proxies `/api/*` to Render to keep session/CSRF cookies first-party. Security headers come from Netlify `_headers`.
2. **API/worker:** one Render free Web Service runs NestJS and optionally embeds the existing BullMQ worker (`WORKER_EMBEDDED=true`) against external free Redis (`rediss://`). Migrations run in the start command. The existing standalone `pnpm worker` process remains available.
3. **Database:** Neon free PostgreSQL; no shared seed on the public database; visitor demo workspaces seed themselves.
4. **Integrations:** Keep `mock_payment`/in-process mock for local/CI determinism; add PayStation/GotiSMS external simulator adapters selected by env (`paystation_sim`/`gotisms_sim`). PayStation IPNs are unsigned, so validation requires a per-request callback token plus status v2 verification before exactly-once settlement. GotiSMS is used only for a fictional payment-receipt SMS after settlement.
5. **SMTP:** Explicit `EMAIL_PROVIDER=smtp` is permitted in production even with `DEMO_MODE=true`; Brevo credentials live only in provider env. Demo/invalid recipient addresses are recorded as simulated and skipped; no shared local accounts are seeded in production.
6. **Rate-limit/proxy:** `TRUST_PROXY_HOPS` configures Express trust proxy so IP throttling and demo caps work behind Netlify/Render proxies; owner verifies the hop count after deployment.
7. **Backups:** `BACKUP_ENABLED=false` in cloud because Render filesystem is ephemeral; rely on Neon backup/branching and document restore verification.

## Consequences

- Positive: zero-infrastructure-cost public demo using the approved monolith; clear provider seams; no real payment/SMS movement; deterministic local tests unchanged.
- Negative/risks: Render free cold starts and sleep pause embedded worker; Netlify proxy cookie behavior must be verified; proxy-hop rate-limiting needs deployment verification; external simulator availability/state is outside our control; Brevo is real email so recipient policy must keep demo identities simulated.
- Follow-up: complete the post-deploy checklist in `docs/portfolio/cloud-deployment.md` and capture live evidence/commit SHA.
