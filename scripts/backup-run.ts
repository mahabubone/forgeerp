import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { backupFileName, withinRetention } from '../apps/api/src/common/backup-math';

const dir = process.env.BACKUP_DIR ?? 'backups';
const retentionDays = Number(process.env.BACKUP_RETENTION_DAYS ?? 14);
mkdirSync(dir, { recursive: true });

const name = backupFileName(new Date());
const path = join(dir, name);
execSync(`docker compose exec -T postgres pg_dump -U forgerp -d forgerp -Fc > "${path}"`, { stdio: 'inherit' });
const size = statSync(path).size;
writeFileSync(join(dir, 'latest.json'), JSON.stringify({ name, size, createdAt: new Date().toISOString() }, null, 2));

const entries = readdirSync(dir)
  .filter((entry) => entry.endsWith('.dump'))
  .map((entry) => ({ name: entry, createdAt: statSync(join(dir, entry)).mtime }));
const kept = new Set(withinRetention(entries, retentionDays).map((entry) => entry.name));
for (const stale of entries.filter((entry) => !kept.has(entry.name))) {
  unlinkSync(join(dir, stale.name));
}
console.log(`Backup complete: ${path} (${size} bytes)`);
