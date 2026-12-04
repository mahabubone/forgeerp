import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { backupFileName, withinRetention } from '../common/backup-math';

export type CommandRunner = (command: string, args: string[]) => string;
export type BackupMode = 'host' | 'docker';

const defaultRunner: CommandRunner = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8' });

function databaseUrl(): string {
  return process.env.DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/forgerp';
}

function adminUrl(): string {
  return process.env.TEST_ADMIN_DATABASE_URL ?? databaseUrl().replace(/\/[^/]*$/, '/postgres');
}

function urlForDatabase(name: string): string {
  return databaseUrl().replace(/\/[^/]*$/, `/${name}`);
}

function modeFromEnv(env: Record<string, string | undefined> = process.env): BackupMode {
  return env.BACKUP_MODE === 'docker' ? 'docker' : 'host';
}

export class BackupService {
  constructor(
    private readonly dir: string = process.env.BACKUP_DIR ?? 'backups',
    private readonly retentionDays: number = Number(process.env.BACKUP_RETENTION_DAYS ?? 14),
    private readonly exec: CommandRunner = defaultRunner,
    private readonly mode: BackupMode = modeFromEnv(),
  ) {}

  private shell(script: string): string {
    return this.exec('sh', ['-c', script]);
  }

  run(now = new Date()) {
    mkdirSync(this.dir, { recursive: true });
    const name = backupFileName(now);
    const path = join(this.dir, name);
    if (this.mode === 'docker') {
      this.shell(`docker compose exec -T postgres pg_dump -U forgerp -d forgerp -Fc > "${path}"`);
    } else {
      this.exec('pg_dump', [databaseUrl(), '-Fc', '-f', path]);
    }
    const size = statSync(path).size;
    writeFileSync(
      join(this.dir, 'latest.json'),
      JSON.stringify({ name, size, createdAt: now.toISOString() }, null, 2),
    );

    const entries = readdirSync(this.dir)
      .filter((entry) => entry.endsWith('.dump'))
      .map((entry) => ({ name: entry, createdAt: statSync(join(this.dir, entry)).mtime }));
    const kept = new Set(withinRetention(entries, this.retentionDays, now).map((entry) => entry.name));
    for (const stale of entries.filter((entry) => !kept.has(entry.name))) {
      unlinkSync(join(this.dir, stale.name));
    }
    return { name, path, size };
  }

  verify() {
    try {
      const manifest = JSON.parse(readFileSync(join(this.dir, 'latest.json'), 'utf8')) as { name: string };
      const path = join(this.dir, manifest.name);
      if (this.mode === 'docker') {
        const psql = (sql: string) => this.shell(`docker compose exec -T postgres psql -U forgerp -d postgres -c "${sql}"`);
        psql('DROP DATABASE IF EXISTS forgerp_verify');
        psql('CREATE DATABASE forgerp_verify');
        try {
          this.shell(`docker compose exec -T postgres pg_restore -U forgerp -d forgerp_verify --clean --if-exists < "${path}"`);
          const output = this.shell(`docker compose exec -T postgres psql -U forgerp -d forgerp_verify -t -c 'select count(*) from organizations'`);
          return { ok: true as const, organizations: Number(output.trim()) };
        } finally {
          psql('DROP DATABASE IF EXISTS forgerp_verify');
        }
      }

      const tempDb = `forgerp_verify_${Date.now()}`;
      this.exec('psql', [adminUrl(), '-c', `CREATE DATABASE ${tempDb}`]);
      try {
        this.exec('pg_restore', [path, '-d', urlForDatabase(tempDb)]);
        const output = this.exec('psql', [urlForDatabase(tempDb), '-t', '-c', 'select count(*) from organizations']);
        return { ok: true as const, organizations: Number(output.trim()) };
      } finally {
        this.exec('psql', [adminUrl(), '-c', `DROP DATABASE IF EXISTS ${tempDb}`]);
      }
    } catch {
      return { ok: false as const, error: 'Restore drill failed' };
    }
  }
}
