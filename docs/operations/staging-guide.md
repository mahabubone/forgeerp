# ForgeERP — Staging / Pilot Launch Guide

> **Audience:** Engineers preparing a staging or pilot environment.  
> **Scope:** Local/pilot staging using pnpm-run processes and PostgreSQL. Production deployment is out of scope.

---

## 1. Prerequisites

- Node.js 24+, pnpm 12+, Docker (for PostgreSQL only).
- A dedicated PostgreSQL database for staging. Never point staging at a test or demo database.

## 2. Environment

Create `.env` from `.env.example` and set **real** values:

| Variable | Purpose | Staging requirement |
| -------- | ------- | ------------------- |
| `DATABASE_URL` | Application database | Dedicated staging database |
| `TEST_DATABASE_URL` | Test database | Separate from staging database |
| `PORT` | API port | e.g. `3000` |
| `WEB_ORIGIN` | CORS origin | Staging web URL |
| `BOOTSTRAP_ADMIN_EMAIL` | Seed administrator | Organisation admin address |
| `BOOTSTRAP_ADMIN_PASSWORD` | Seed administrator password | **Must not be `change-me`** |
| `REDIS_URL` | BullMQ queue backend | e.g. `redis://localhost:6379` |
| `EMAIL_PROVIDER` | `local` or `smtp` | `smtp` outside development/test |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP transport | Required for `smtp` |
| `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | SMTP auth/sender | Secrets from environment only |
| `DEMO_MODE`, `WEBHOOK_SIGNING_SECRET`, `TRUST_PROXY`, `SWAGGER_ENABLED` | Public demo safety controls | `DEMO_MODE=true` required in production; see `docs/portfolio/deployment.md` |
| `BACKUP_MODE` | `host` or `docker` | `host` with `postgresql-client` installed; `docker` for local Compose |
| `BACKUP_DIR`, `BACKUP_RETENTION_DAYS` | Backup location and retention | Outside git, e.g. `backups`, 14 days |
| `BACKUP_SCHEDULE`, `BACKUP_VERIFY_SCHEDULE` | Worker cron patterns | Daily backup, weekly restore drill |
| `PERF_LIST_P95_MS`, `PERF_CREATE_P95_MS`, `PERF_DASHBOARD_P95_MS` | CI p95 thresholds | Defaults 300/500/1500 ms |

### SMTP validation

Set `EMAIL_PROVIDER=smtp` with `SMTP_HOST`, `SMTP_PORT` (587 for STARTTLS, 465 for TLS), `SMTP_SECURE`, and optional auth/sender values. `SMTP_USER`/`SMTP_PASSWORD` stay in the deployment environment; never put them in `.env` in source control. Validate before launch:

```bash
pnpm email:check
```

The command prints redacted provider settings and exits non-zero on a failed connection. The same check is available to an administrator at `POST /api/v1/email/verify-connection`; settings are visible (without secrets) at `GET /api/v1/email/provider`. `local` is rejected outside development/test. In `DEMO_MODE=true`, email delivery is simulated in-process and no real SMTP provider may be configured.

The seed refuses to run with the default password when `NODE_ENV=production`.

## 3. Deploy steps

```bash
docker compose up -d postgres redis
pnpm install --frozen-lockfile
NODE_ENV=production pnpm db:migrate
NODE_ENV=production pnpm db:seed
pnpm build
```

Start the API and web with pnpm scripts (no application containers):

```bash
pnpm --filter @forgerp/api dev   # API on $PORT
pnpm --filter @forgerp/web dev   # Web on :5173, proxies /api
pnpm worker                       # BullMQ worker (session cleanup)
```

## 4. Verify

```bash
curl -sS http://localhost:3000/api/v1/health
# {"status":"ok","database":"ok","uptimeSeconds":...,"timestamp":"..."}

pnpm test:all                       # 417 automated tests (502 including web unit)
pnpm test:contract                  # API/web type drift
pnpm test:coverage                  # baseline coverage thresholds
pnpm --filter @forgerp/web test:e2e # browser suite (API must be running)
pnpm test:load http://localhost:3000/api/v1/health 10 10   # load smoke
```

Swagger UI is at `/api/docs`; API base is `/api/v1`.

## 5. Backups and reset

- The worker runs `backup-run` daily and `backup-verify-run` weekly; failures are logged and leave the previous backup untouched. Host mode requires `pg_dump`, `psql`, and `pg_restore` on the host; use `BACKUP_MODE=docker` with the Compose PostgreSQL service locally.
- Follow [`backup-restore.md`](./backup-restore.md) before destructive changes.
- `pnpm db:seed` is idempotent by organization; for a clean demo, drop/recreate the database, migrate, then seed.

## 6. Known limitations (state these to pilot users)

- Statutory filings produce draft working papers only; internal review and evidence do not authorize or submit a filing.
- Bank feeds, cash pooling, and advanced treasury are deferred; manual statement import is available.
- Foreign-currency receipts/payments must be unallocated.
- The CI performance gate asserts §22.2 p95 targets against seeded data; see `pnpm test:perf:ci`.
- Printing uses browser print/save-as-PDF; no server PDF.
- Branch scoping assigns one branch per membership.

## 7. Security notes

- Rotate the bootstrap password immediately after first login.
- Sessions are httpOnly, SameSite=lax, 12-hour TTL; `secure` is enabled when `NODE_ENV=production`. The CSRF cookie is readable (double-submit) and SameSite=lax.
- Login is protected by per-account lockout and per-IP throttling; unsafe methods require a CSRF token. MFA and verified email addresses are supported; keep staging access restricted.
