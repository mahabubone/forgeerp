# Security and Demo Safety

## Controls implemented

- **Authentication:** scrypt password hashing with random salt and `timingSafeEqual`; httpOnly/SameSite/secure-in-production session cookie; 12h TTL; per-account lockout; persistent per-IP login throttle; MFA TOTP/recovery codes **enforced at login** when enrolled (`AuthService.login` requires `mfaCode` and calls `MfaService.verifySignIn`).
- **Authorization:** `AuthGuard` + `PermissionGuard` with 47 permissions; organization derived from the session; management operations verify target membership in the active organization (including admin password reset and user deactivation); `MembersService.inviteNew` performs SMTP outside the DB transaction.
- **HTTP hardening:** CSP, HSTS (production), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `X-Powered-By` disabled, trusted proxy hop count (`TRUST_PROXY_HOPS`, legacy `TRUST_PROXY=true` alias for one hop), CORS allowlist from `WEB_ORIGIN`, double-submit CSRF, request IDs, JSON log redaction and query-string-free request logs.
- **Rate limiting:** in-memory fixed-window middleware for `/api/v1/demo/*` (10 / 15 min per IP), `/api/v1/integrations/*` (60 / min) and other API mutations (240 / min). Suitable for one instance; a multi-replica deployment needs shared rate-limit storage.
- **Production config validation:** refuses to start without `DEMO_MODE=true`, an explicit public https `WEB_ORIGIN`, a strong `WEBHOOK_SIGNING_SECRET` (>= 24 chars), a non-default bootstrap password and `REDIS_URL` when the worker is enabled; fails fast at startup if a configured payment, SMS or SMTP provider is missing credentials. Swagger is disabled in production unless `SWAGGER_ENABLED=true`. Real provider names are rejected; only the simulated ESS providers and explicit Brevo SMTP are allowed in the cloud profile.
- **Uploads:** MIME allowlist and size validation in `apps/api/src/modules/files/file-validation.ts`.
- **Dependencies:** `pnpm audit --prod` reports no known vulnerabilities after upgrading `nodemailer` to 11.1.0, `bullmq` to 6.9.1 and `@types/nodemailer` to 8.0.2 (all unit/integration/API/E2E suites and worker startup re-verified).
- **Cloud integration security (2026-12-24):** PayStation IPNs are unsigned and success-only, so the public webhook requires a per-request token stored only as SHA-256 hash, then verifies transaction status v2 server-side and matches invoice/trx/amount/currency before a single transactional settlement. Duplicate event IDs are unique-constrained and ignored. GotiSMS uses idempotency keys and fictional masked/mock recipients; SMS failures never block settlement. Request logs exclude query strings so callback tokens never appear in logs.
- **Brevo SMTP policy:** explicit `EMAIL_PROVIDER=smtp` is allowed in cloud demo per owner direction; demo (`@demo.invalid`) and `invalid.local` recipients are always simulated locally and never sent externally. SMTP password is injected only through deployment secrets. No shared local admin accounts are seeded in the public cloud database.
- **Cloud networking:** Netlify proxies `/api/*` to Render to keep cookies first-party; `TRUST_PROXY_HOPS` must be verified after deployment so rate limits see the real visitor IP. Swagger remains disabled in production; Render/Neon/Redis management interfaces are provider-managed and private.

## Interactive demo isolation

- `POST /api/v1/demo/start` is public but rate-limited (10 / 15 min per IP) and capped at `DEMO_MAX_ACTIVE_SESSIONS` (default 10).
- Each visitor receives a new organization (`DEMO-<hex>`) seeded with the Northstar story and a dedicated `demo-<hex>@demo.invalid` identity. No shared demo password, no self-registration.
- Sessions expire after `DEMO_TTL_MINUTES` (default 60). `AuthGuard` rejects expired sessions; `cleanupExpired()` runs opportunistically on demo start and hourly in the worker, deleting only organizations referenced by `demo_workspaces`, anonymizing demo users and preserving append-only audit rows (migrations 0029, 0031–0033).
- Role presets: executive (read-only), warehouse, production, sales, admin (workflow + Integration Lab; no org/user/role management or finance reversal). Switched server-side via `POST /demo/role`.
- Banner: “Portfolio demo — fictional data; no real transactions or messages.” Integration Lab adds “SIMULATED PAYMENT — NO REAL MONEY MOVES”.

## Public exposure checklist (see cloud-deployment.md for the free-tier runbook)

- [ ] Exact public hostname/origins configured (`WEB_ORIGIN`, `PUBLIC_API_URL`); only static SPA assets and `/api` routed publicly.
- [ ] PostgreSQL, Redis and worker bound to private interfaces; no management ports exposed. In the cloud profile use Neon SSL, TLS Redis (`rediss://`) and Render environment secrets.
- [ ] Unique production secrets outside Git; local `.env.example` defaults never deployed.
- [ ] Backup/restore procedure verified for the chosen database; log review confirms no credentials or callback tokens.
- [ ] External dependency/secret scan and TLS check from outside the service.
- [ ] Post-deploy smoke checklist in [`cloud-deployment.md`](./cloud-deployment.md) completed and deployed SHA recorded.

See [`deployment.md`](./deployment.md) for the historical VPS owner inputs and [`cloud-deployment.md`](./cloud-deployment.md) for the free-tier cloud deployment steps.
