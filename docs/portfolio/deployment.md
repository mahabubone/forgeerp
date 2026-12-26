# Deployment Preparation (Owner-Gated)

> **Cloud free-tier deployment path:** the owner directed and then approved (via CLI/API) an all-free-tier cloud deployment using **Render (API), Neon (PostgreSQL), Netlify (web), Upstash (TLS Redis), ESS simulators and Brevo SMTP**. Live since 2026-12-26 at `https://forgerp-demo.netlify.app` and `https://forgerp-api.onrender.com`. See [`cloud-deployment.md`](./cloud-deployment.md) for the runbook, environment matrix, secret checklist and live post-deploy verification. Secrets and cloud account credentials live only in provider environments/local credential files; no owner VPS access was performed by agents.
>
> **Historical owner-VPS baseline:** the notes below remain as the VPS-era preparation baseline; no agent has accessed or mutated the owner's VPS.

## Required owner inputs

1. Exact public hostname allocated by the NetBird reverse-proxy setup.
2. Whether the proxy forwards to a private VPS address/port or uses another supported route.
3. VPS OS/version and available CPU/RAM/disk.
4. Existing reverse-proxy software and who owns its configuration.
5. Whether PostgreSQL and Redis already run on the VPS or should be installed as private services.
6. Preferred deployment user and approved SSH/private connectivity method.
7. GitHub Actions deployment credential mechanism.
8. Backup destination and retention requirement.
9. Public release approval and demo activation approval.

## Target process topology (to confirm with owner)

| Component | Exposure | Notes |
|---|---|---|
| Reverse proxy | Public HTTPS | TLS, security headers, `/api` to API, static SPA assets |
| React static build | Private file/process | Served by proxy or a small private static process |
| NestJS API | Private loopback/LAN | `NODE_ENV=production`, `DEMO_MODE=true`, `TRUST_PROXY` only behind trusted hop |
| BullMQ worker | Private process | `pnpm worker`; requires Redis |
| PostgreSQL | Private | Local/LAN only; least-privilege application user |
| Redis | Private | Local/LAN only |
| Backups & logs | Outside release directory | Persistent paths outside Git |

## Production environment checklist

- `NODE_ENV=production`
- `DEMO_MODE=true` (fail-closed demo-only provider gate)
- `WEB_ORIGIN=https://<owner-hostname>` (exact origin)
- `WEBHOOK_SIGNING_SECRET=<>=24-char unique random secret>`
- `IP_HASH_SALT=<unique random salt>`
- `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` (non-default; bootstrap seed accounts disabled/unused for visitors)
- `DATABASE_URL`, `TEST_DATABASE_URL` (separate), `REDIS_URL` (private)
- `TRUST_PROXY=true` only if behind a single trusted proxy hop
- `SWAGGER_ENABLED=false` (default in production)
- `EMAIL_PROVIDER` unset in demo mode (simulated `demo` provider)
- Timezone: `Asia/Dhaka` for demo business data; UTC acceptable for server logs if consistent

## Release procedure (once owner inputs are supplied)

1. Run full local release-candidate verification (`docs/portfolio/release-checklist.md`).
2. Take and verify a database backup before migrations.
3. Deploy a timestamped release artifact; apply backward-compatible migrations (`pnpm db:migrate`).
4. Restart API and worker; run `/api/v1/health/ready` and public-route smoke checks.
5. Switch the web asset/release symlink only after checks pass; retain the previous release for rollback.
6. Verify external HTTPS reachability, CORS/session cookies, Swagger policy, private port denial and demo isolation.
7. Record deployed commit SHA and result; do not run irreversible rollback migrations without owner approval (database rollback is a restore operation).

## Emergency controls

- Disable interactive demo without taking down the landing page: stop/deny `/api/v1/demo/start` at the reverse proxy while keeping static routes public.
- Disable all public access: switch proxy to a maintenance page; stop application processes without touching PostgreSQL.
