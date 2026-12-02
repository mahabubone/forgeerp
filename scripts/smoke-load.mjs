// Minimal HTTP load smoke. Requires a running API and seeded data.
// Usage: pnpm test:load [url] [durationSeconds] [concurrency]
import process from 'node:process';

const url = process.argv[2] ?? process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1/auth/me';
const durationSeconds = Number(process.argv[3] ?? 10);
const concurrency = Number(process.argv[4] ?? 10);

const deadline = Date.now() + durationSeconds * 1000;
const latencies = [];
let ok = 0;
let failed = 0;

async function worker() {
  while (Date.now() < deadline) {
    const started = performance.now();
    try {
      const response = await fetch(url);
      // 401 is expected for an unauthenticated auth/me probe; any HTTP response is a valid connection.
      latencies.push(performance.now() - started);
      if (response.status < 500) ok += 1;
      else failed += 1;
    } catch {
      failed += 1;
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, worker));
latencies.sort((a, b) => a - b);
const pct = (p) => (latencies[Math.floor((latencies.length - 1) * p)] ?? 0).toFixed(1);
console.log(JSON.stringify({
  url,
  durationSeconds,
  concurrency,
  total: ok + failed,
  ok,
  failed,
  p50_ms: pct(0.5),
  p95_ms: pct(0.95),
}, null, 2));
if (failed > 0) process.exitCode = 1;
