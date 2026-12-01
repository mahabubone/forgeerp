# ForgeERP — Backup and Restore

> Local development and portfolio demonstration procedure. Production backup policy is out of P0 scope.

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