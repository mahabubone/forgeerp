import { execSync } from 'node:child_process';
import { join } from 'node:path';

const dump = process.argv[2];
if (!dump) throw new Error('Usage: backup:verify <dump-file>');

execSync(`docker compose exec -T postgres psql -U forgerp -d postgres -c 'DROP DATABASE IF EXISTS forgerp_verify'`, { stdio: 'inherit' });
execSync(`docker compose exec -T postgres psql -U forgerp -d postgres -c 'CREATE DATABASE forgerp_verify'`, { stdio: 'inherit' });
execSync(`docker compose exec -T postgres pg_restore -U forgerp -d forgerp_verify --clean --if-exists < "${join(process.cwd(), dump)}"`, { stdio: 'inherit' });
const output = execSync(`docker compose exec -T postgres psql -U forgerp -d forgerp_verify -t -c 'select count(*) from organizations'`, { encoding: 'utf8' });
console.log(`Restore drill verified ${output.trim()} organizations`);
