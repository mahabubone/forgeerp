// Multi-endpoint HTTP load scenario. Requires a running API.
// Usage: node scripts/load-scenario.mjs [durationSeconds] [concurrency]
import process from 'node:process';

const first = process.argv[2] ?? '';
const base = first.startsWith('http') ? first : (process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1');
const durationSeconds = Number((first.startsWith('http') ? process.argv[3] : first) ?? 10);
const concurrency = Number(process.argv[first.startsWith('http') ? 4 : 3] ?? 10);
const paths = ['/health', '/auth/me', '/notifications/unread-count'];

const deadline = Date.now() + durationSeconds * 1000;
const latencies = [];
const errors = [];
let ok = 0;

async function worker(index) {
  let step = 0;
  while (Date.now() < deadline) {
    const path = paths[(index + step) % paths.length];
    step += 1;
    const started = performance.now();
    try {
      const response = await fetch(`${base}${path}`, { credentials: 'include' });
      latencies.push(performance.now() - started);
      if (response.status >= 500) errors.push(`${path}: ${response.status}`);
      else ok += 1;
    } catch (error) {
      errors.push(`${path}: ${String(error)}`);
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, (_, i) => worker(i)));
latencies.sort((a, b) => a - b);
const pct = (p) => (latencies[Math.floor((latencies.length - 1) * p)] ?? 0).toFixed(1);
console.log(JSON.stringify({
  base,
  paths,
  durationSeconds,
  concurrency,
  ok,
  errors: errors.length,
  p50_ms: pct(0.5),
  p95_ms: pct(0.95),
}, null, 2));
if (errors.length > 0) process.exitCode = 1;
