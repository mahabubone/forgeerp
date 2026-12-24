# Release Checklist

## Local release candidate (verified 2026-12-24)

- [x] `pnpm lint` — pass
- [x] `pnpm typecheck` — pass
- [x] `pnpm build` — pass
- [x] `pnpm test:contract` — pass (31 web types ↔ Drizzle tables)
- [x] `pnpm test:unit` — 141 API unit + 85 web unit = 226 passed
- [x] `pnpm test:integration` — 137 passed
- [x] `pnpm test:api` — 120 passed
- [x] `pnpm test:e2e` (API workflows) — 19 passed
- [x] `pnpm test:all` — 417 passed (502 including web unit tests)
- [x] `pnpm test:coverage` — pass (API 18.55% lines / 62.77% branches; Web 85.11% lines / 79.53% branches / 91.2% functions)
- [x] `pnpm test:api` includes cloud ESS adapters (hosted checkout, status-v2 verification, duplicate IPN, mismatch, timeout, SMS log) with stubbed ESS fetch (no external calls in tests)
- [x] `pnpm --filter @forgerp/web test:e2e` — 104 browser tests passed (including Integration Lab failure/pending/read-only role and demo teardown)
- [x] `pnpm db:migrate` + `pnpm db:seed` + `pnpm demo:screens` — pass
- [x] Live API health, Swagger policy, public landing/demo/Integration Lab smoke — pass locally
- [x] Local backup + restore drill (`pnpm backup:run` → `pnpm backup:verify backups/forgerp-2026-12-23T20-36-44-236Z.dump`) — restored 7 organizations into `forgerp_verify`
- [x] `pnpm audit --prod` — no known vulnerabilities (after nodemailer 11.1.0 / bullmq 6.9.1 security upgrades; full suite re-run and worker startup smoke passed)
- [x] `pnpm test:perf:ci` — pass (p95 list 8.9 ms, create 11.8 ms, dashboard 18.3 ms)
- [x] Cross-tenant negative tests (including cross-org user admin, privacy export/anonymize, multi-org deactivation), MFA enforcement, duplicate/concurrent callback tests, per-IP/global demo caps, immediate demo teardown, demo isolation and cleanup tests — pass
- [x] New batch verified: decimal-safe print/PDF with resolved names, historical inventory valuation, currency-aware statutory drafts, real scheduled report summaries, seed-template idempotency, SDD specs INTEG-001/DEMO-001 and ADRs 0002–0004

## Free-tier cloud deployment (owner-deployed; see cloud-deployment.md)

- [x] `render.yaml`, `netlify.toml`, `_headers`, migration `0034`, embedded worker/Redis config, in-process maintenance, PayStation/GotiSMS adapters, Brevo SMTP policy documented and locally tested
- [ ] Owner creates/connects Render, Neon, Netlify and free Redis services; sets secrets (`SMTP_PASSWORD`, ESS fake credentials, `DATABASE_URL`, `REDIS_URL`, `WEB_ORIGIN`, `PUBLIC_API_URL`, `BOOTSTRAP_ADMIN_PASSWORD`)
- [ ] Live cloud smoke: Netlify cookie/CSRF proxy, hosted checkout IPN, duplicate callback, timeout, SMS delivery log, trust-proxy hops, health/readiness, Swagger disabled, no secrets in logs
- [ ] Live migration result and deployed commit SHA recorded

## Owner-gated VPS baseline (historical; not executed by agents)

- [ ] VPS environment and process topology confirmed (§16 inputs)
- [ ] Production secrets generated and stored outside Git
- [ ] CI deploy workflow configured with approved credentials
- [ ] Reverse-proxy hostname, HTTPS and route allowlist configured externally
- [ ] Backup and verified restore rehearsal on the VPS
- [ ] External visitor acceptance from outside the VPS
- [ ] Public release and demo activation approval; tag and deployed SHA recorded
- [ ] Walkthrough video published (only after owner approves destination)
