import { beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackupService } from './backup.service';

describe('backup service', () => {
  let dir: string;
  let calls: Array<[string, string[]]>;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'forgerp-backup-'));
    calls = [];
  });

  function fakeRunner() {
    return (command: string, args: string[]) => {
      calls.push([command, args]);
      if (command === 'pg_dump') writeFileSync(args[3], 'dump-contents');
      if (command === 'psql' && args[1] === '-t') return '7\n';
      return '';
    };
  }

  it('dumps the database, records a manifest and keeps only recent backups', () => {
    writeFileSync(join(dir, 'forgerp-stale.dump'), 'old');
    const stale = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    utimesSync(join(dir, 'forgerp-stale.dump'), stale, stale);
    const service = new BackupService(dir, 14, fakeRunner());
    const result = service.run(new Date());

    expect(calls[0][0]).toBe('pg_dump');
    expect(calls[0][1]).toContain('-Fc');
    expect(result.size).toBeGreaterThan(0);
    expect(readdirSync(dir)).toContain(result.name);
    expect(readdirSync(dir)).not.toContain('forgerp-stale.dump');
    const manifest = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8'));
    expect(manifest.name).toBe(result.name);
    expect(JSON.stringify(manifest)).not.toContain('password');
  });

  it('restores into a temporary database and cleans it up', () => {
    const service = new BackupService(dir, 14, fakeRunner());
    service.run(new Date());
    const result = service.verify();

    expect(result.ok).toBe(true);
    expect(result.organizations).toBe(7);
    expect(calls.some(([command]) => command === 'pg_restore')).toBe(true);
    expect(calls.filter(([command, args]) => command === 'psql' && String(args[2]).includes('DROP DATABASE'))).toHaveLength(1);
  });

  it('reports a failed restore without throwing', () => {
    const service = new BackupService(dir, 14, (command, args) => {
      calls.push([command, args]);
      if (command === 'pg_dump') writeFileSync(args[3], 'dump');
      if (command === 'pg_restore') throw new Error('secret credentials');
      return '';
    });
    service.run(new Date());
    expect(service.verify()).toEqual({ ok: false, error: 'Restore drill failed' });
  });
});

describe('backup service in docker mode', () => {
  it('uses docker compose for dumps and restores', () => {
    const dir = mkdtempSync(join(tmpdir(), 'forgerp-backup-docker-'));
    const calls: string[] = [];
    const service = new BackupService(dir, 14, (command, args) => {
      const line = command === 'sh' ? args[1] : `${command} ${args.join(' ')}`;
      calls.push(line);
      const target = /> "([^"]+)"/.exec(line);
      if (target) writeFileSync(target[1], 'dump');
      if (line.includes('-t -c')) return '3\n';
      return '';
    }, 'docker');
    const backup = service.run(new Date());
    const result = service.verify();
    expect(calls.some((line) => line.includes('docker compose exec -T postgres pg_dump'))).toBe(true);
    expect(calls.some((line) => line.includes('pg_restore'))).toBe(true);
    expect(result).toEqual({ ok: true, organizations: 3 });
    expect(backup.size).toBeGreaterThan(0);
  });
});
