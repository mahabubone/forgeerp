# ForgeERP — Backup and Restore

> Local development and portfolio demonstration procedure. Production backup policy is out of scope.

## Automated backups

The worker registers two repeatable jobs (see `apps/api/src/worker/main.ts`):

| Job | Default schedule | Purpose |
| --- | ---------------- | ------- |
| `backup-run` | `0 2 * * *` | Dump the database and prune backups outside retention |
| `backup-verify-run` | `0 3 * * 0` | Restore the latest dump into a temporary database and count organizations |

Set `BACKUP_MODE=host` when `pg_dump`/`psql`/`pg_restore` are installed on the host (CI), or `BACKUP_MODE=docker` to use the local Compose PostgreSQL service. Backups live in `BACKUP_DIR` (default `backups`, outside git) with `BACKUP_RETENTION_DAYS` (default 14). Failures are logged by the worker and are never reported as successful. Manual triggers: `pnpm backup:run` and `pnpm backup:verify <dump-file>`.

## Backup

```bash
docker compose exec -T postgres pg_dump -U forgerp -d forgerp -Fc > forgerp.backup
```

Verify the file exists and is non-empty:

```bash
ls -lh forgerp.backup
```

## Restore into a fresh database

```bash
docker compose exec -T postgres createdb -U forgerp forgerp_restore
docker compose exec -T postgres pg_restore -U forgerp -d forgerp_restore --clean --if-exists < forgerp.backup
```

## Verify the restore

```bash
DATABASE_URL=postgres://forgerp:forgerp@localhost:5432/forgerp_restore pnpm --filter @forgerp/api test:integration
```

The integration suite creates and migrates `forgerp_test`; for a restore check, point `TEST_DATABASE_URL` at a temporary database and run the same suite.

## Notes

- Never commit real credentials or production connection strings.
- Back up before destructive local experiments.
- Restoration is a local development and demo procedure, not a production runbook.