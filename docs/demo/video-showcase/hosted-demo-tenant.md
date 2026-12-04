# Hosted Demo Tenant — Internal Preparation (Never Filmed)

> **Audience:** engineers preparing the recording environment.  
> **Rule:** nothing in this document appears in the public playlist.

## 1. Environment

Use one provider-agnostic Linux VM with the approved ForgeERP stack:

- Node.js 24+, pnpm 12+, Docker for PostgreSQL/Redis/Mailpit.
- Application started with repository pnpm scripts; no Kubernetes, no application containers, no new managed services.
- TLS termination in front of the web app and API using a dedicated demo domain.
- Environment values supplied outside source control; replace the default bootstrap password before any recording.
- Use only seeded demo data. Never load real customer data.

Setup follows [`../../operations/staging-guide.md`](../../operations/staging-guide.md) and [`../README.md`](../README.md).

## 2. Demo accounts used on camera

| Account | Password source | Visible role |
| ------- | --------------- | ------------ |
| `admin@forgerp.local` | Demo environment secret, never typed on camera after first setup | Tenant administrator |
| `warehouse@forgerp.local` | Same | Warehouse user |
| `viewer@forgerp.local` | Same | Read-only user |

Never display the password value in a video, screenshot, terminal capture, or description.

## 3. Before each recording

1. Confirm the public URL and health endpoint respond.
2. Restore the episode snapshot (see the runbook’s “expected state” section).
3. Sign in once and confirm the expected counts: 12 open sales orders, 38 open purchase orders, 12 active work orders (these come from the seeded Overview screen; verify visually).
4. Set browser zoom to 100% and window to 1440×900 or 1920×1080.
5. Hide terminal, IDE, cloud console, password managers, and notification pop-ups.
6. Run the runbook rehearsal once; correct any state drift before recording.

## 4. Reset procedure

For a clean demo tenant:

```bash
docker compose down postgres
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
```

If an episode needs a partial reset instead, follow the “Reset instructions” section of that episode runbook rather than recreating the whole database.

## 5. Snapshots

- Keep one database dump per episode named `snapshot-EP-NN.dump` outside git.
- Store the matching environment version (commit SHA) in the tracker notes.
- Never commit dumps, `.env` files, or credentials.

## 6. What must stay off camera

- Terminal output, `.env` contents, cloud console, Docker commands.
- Backups, CI, GitLab/GitHub, code editors.
- Internal ops: email provider config, audit retention config, security hardening.
- Real customer names, addresses, or documents.

If any of these appear in a take, discard the take.
