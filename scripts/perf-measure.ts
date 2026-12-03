const base = process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1';
const paths = ['/health', '/auth/me', '/notifications/unread-count'];
const durationMs = Number(process.argv[2] ?? 10000);

const latencies: number[] = [];
const deadline = Date.now() + durationMs;
const worker = async () => {
  let i = 0;
  while (Date.now() < deadline) {
    const start = performance.now();
    try {
      await fetch(`${base}${paths[i % paths.length]}`);
      latencies.push(performance.now() - start);
    } catch {
      // counted as missing sample
    }
    i += 1;
  }
};
await Promise.all(Array.from({ length: 10 }, worker));
latencies.sort((a, b) => a - b);
const pct = (p: number) => latencies[Math.floor((latencies.length - 1) * p)] ?? 0;
console.log(JSON.stringify({
  base,
  samples: latencies.length,
  p50_ms: Number(pct(0.5).toFixed(1)),
  p95_ms: Number(pct(0.95).toFixed(1)),
}, null, 2));
