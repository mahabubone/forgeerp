// CI performance gate. Requires a running API with seeded data.
// Usage: pnpm test:perf:ci [durationSeconds] [concurrency]
import { percentile, evaluateThresholds, thresholdsFromEnv } from '../apps/api/src/common/perf-math';

const base = (process.env.API_BASE_URL ?? 'http://localhost:3000/api/v1').replace(/\/$/, '');
const durationMs = Number(process.argv[2] ?? process.env.PERF_DURATION_SECONDS ?? 8) * 1000;
const concurrency = Number(process.argv[3] ?? process.env.PERF_CONCURRENCY ?? 5);
const email = process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-me';

type Jar = Map<string, string>;

function mergeCookies(jar: Jar, response: Response): string {
  for (const value of response.headers.getSetCookie()) {
    const [pair] = value.split(';');
    const separator = pair.indexOf('=');
    if (separator > 0) jar.set(pair.slice(0, separator).trim(), pair.slice(separator + 1).trim());
  }
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

async function request(method: string, path: string, jar: Jar, body?: unknown, csrf?: string) {
  const headers: Record<string, string> = {
    Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  mergeCookies(jar, response);
  return { status: response.status, text };
}

const jar: Jar = new Map();
const login = await request('POST', '/auth/login', jar, { email, password });
if (login.status !== 200 && login.status !== 201) {
  throw new Error(`Performance gate login failed with status ${login.status}`);
}

const csrf = await request('GET', '/auth/csrf', jar);
const token = (JSON.parse(csrf.text) as { token?: string }).token ?? '';

const samples = { list: [] as number[], create: [] as number[], dashboard: [] as number[] };
const deadline = Date.now() + durationMs;

async function worker(index: number) {
  let i = 0;
  while (Date.now() < deadline) {
    const category: keyof typeof samples = i % 3 === 0 ? 'list' : i % 3 === 1 ? 'create' : 'dashboard';
    const started = performance.now();
    try {
      if (category === 'create') {
        await request('POST', '/units', jar, { code: `PERF-${index}-${i}`, name: `Perf unit ${index}-${i}` }, token);
      } else {
        await request('GET', category === 'list' ? '/products' : '/dashboard/overview', jar);
      }
      samples[category].push(performance.now() - started);
    } catch {
      // Failed requests are not counted as successful samples.
    }
    i += 1;
  }
}

await Promise.all(Array.from({ length: concurrency }, (_, index) => worker(index)));

const p95 = (values: number[]) => Number(percentile(values, 0.95).toFixed(1));
const results = {
  listP95: p95(samples.list),
  createP95: p95(samples.create),
  dashboardP95: p95(samples.dashboard),
};
const thresholds = thresholdsFromEnv();
const failures = evaluateThresholds(results, thresholds);
console.log(JSON.stringify({
  base,
  durationMs,
  concurrency,
  samples: Object.fromEntries(Object.entries(samples).map(([key, value]) => [key, value.length])),
  thresholds,
  results,
  failures,
}, null, 2));
if (failures.length > 0) process.exitCode = 1;
