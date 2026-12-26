# Release Checklist

## Local release candidate (verified 2026-12-26)

- [x] `pnpm lint` — pass
- [x] `pnpm typecheck` — pass
- [x] `pnpm build` — pass
- [x] `pnpm test:contract` — pass (31 web types ↔ Drizzle tables)
- [x] `pnpm test:unit` — 141 API unit + 102 web unit = 243 passed
- [x] `pnpm test:integration` — 137 passed
- [x] `pnpm test:api` — 120 passed
- [x] `pnpm test:e2e` (API workflows) — 19 passed
- [x] `pnpm test:all` — 417 passed (519 including web unit tests)
- [x] `pnpm test:coverage` — pass (API 18.62% lines / 63.02% branches; Web 87% lines / 80.17% branches / 92.78% functions)
- [x] `pnpm test:api` includes cloud ESS adapters (hosted checkout, status-v2 verification, duplicate IPN, mismatch, timeout, SMS log) with stubbed ESS fetch (no external calls in tests)
- [x] `pnpm --filter @forgerp/web test:e2e` — 107 browser tests passed (including 3 API wake-gate tests: cold-start modal, warm path and mid-session recovery; Integration Lab failure/pending/read-only role and demo teardown)
- [x] `pnpm db:migrate` + `pnpm db:seed` + `pnpm demo:screens` — pass
- [x] Live API health, Swagger policy, public landing/demo/Integration Lab smoke — pass locally
- [x] Local backup + restore drill (`pnpm backup:run` → `pnpm backup:verify backups/forgerp-2026-12-23T20-36-44-236Z.dump`) — restored 7 organizations into `forgerp_verify`
- [x] `pnpm audit --prod` — no known vulnerabilities (after nodemailer 11.1.0 / bullmq 6.9.1 security upgrades; full suite re-run and worker startup smoke passed)
- [x] `pnpm test:perf:ci` — pass (p95 list 9.1 ms, create 11.6 ms, dashboard 36.9 ms)
- [x] Cross-tenant negative tests (including cross-org user admin, privacy export/anonymize, multi-org deactivation), MFA enforcement, duplicate/concurrent callback tests, per-IP/global demo caps, immediate demo teardown, demo isolation and cleanup tests — pass
- [x] API wake gate (issue #8): `ApiWakeGate` / `probeApiHealth` / availability signal / non-dismissible `Dialog` + retry/backoff/mid-session recovery tests; README refreshed with live links, topology, safety wording and actual results
- [x] New batch verified: decimal-safe print/PDF with resolved names, historical inventory valuation, currency-aware statutory drafts, real scheduled report summaries, seed-template idempotency, SDD specs INTEG-001/DEMO-001 and ADRs 0002–0004

## Free-tier cloud deployment (deployed live 2026-12-26)

- [x] `render.yaml`, `netlify.toml`, `_headers`, migrations `0034`–`0035`, embedded worker/TLS Redis config, in-process maintenance fallback, PayStation/GotiSMS adapters, Brevo SMTP policy implemented and locally tested
- [x] Owner provisioned Neon `forgerp-demo`, Render `forgerp-api` (Singapore free web service), Upstash TLS Redis, Netlify `forgerp-demo` (public), Brevo IP blocking deactivated, ESS fake credentials, and deployment secrets (files/secrets outside Git)
- [x] Live smoke: `https://forgerp-demo.netlify.app` 200 with CSP/HSTS headers + SPA assets; API `/health/live` ok commit `91843bc`; `/health/ready` `database: ok, queue: ok`; `/api/docs` 404; demo start with cookie/CSRF through Netlify proxy; ESS hosted checkout → payment → status-v2 IPN settlement (`SUCCEEDED`, receipt + journal, trial balance balanced); duplicate IPN replay ignored with same receipt/journal; masked receipt SMS `SENT`; `demo/end` 200 cleanup
- [x] Live migration applied to Neon (0 seeded organizations); live bug fixes committed: `80b5639` (whole-taka PayStation amount) and `1beeea2` (fresh-DB demo teardown function)
- [x] Live deployment recorded: Web `https://forgerp-demo.netlify.app` · API `https://forgerp-api.onrender.com` · branch `dev` · commit `91843bc` including API wake gate issue #8 (evidence in `docs/portfolio/cloud-deployment.md`)

## Owner-gated VPS baseline (historical; not executed by agents)

- [ ] VPS environment and process topology confirmed (§16 inputs)
- [ ] Production secrets generated and stored outside Git
- [ ] CI deploy workflow configured with approved credentials
- [ ] Reverse-proxy hostname, HTTPS and route allowlist configured externally
- [ ] Backup and verified restore rehearsal on the VPS
- [ ] External visitor acceptance from outside the VPS
- [ ] Public release and demo activation approval; tag and deployed SHA recorded
- [ ] Walkthrough video published (only after owner approves destination)
