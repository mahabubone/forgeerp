import { Link } from '@tanstack/react-router';
import { Alert, Card, CardContent, CardHeader, CardTitle } from '@forgerp/ui';
import { PublicShell } from './PublicShell';
import { BASELINE_COMMIT, TECH_STACK, VERIFIED_DATE } from './content';

const LAYERS = [
  {
    title: '1. HTTP boundary',
    detail: 'NestJS controllers under /api/v1 validate DTOs with whitelist + forbidNonWhitelisted, enforce AuthGuard/PermissionGuard, double-submit CSRF, request IDs and rate limits. Organization comes only from the session.',
  },
  {
    title: '2. Feature services',
    detail: 'Controller → Service → Drizzle. Business rules live in the owning feature module (inventory, procurement, manufacturing, sales, finance, integrations, demo) and communicate through direct NestJS DI.',
  },
  {
    title: '3. Persistence',
    detail: 'One PostgreSQL database with 94 tables and 34 reviewed migrations. numeric(18, 6) money/quantities, explicit currency, unique constraints for idempotency, foreign keys and append-only audit_logs triggers.',
  },
  {
    title: '4. Background & integrations',
    detail: 'One private BullMQ worker handles session cleanup, scheduled reports, backups and restore drills. Demo mode uses in-process mock payment and simulated email providers; no external provider is contacted.',
  },
];

export function ArchitecturePage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">Engineering overview</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Architecture &amp; data flow</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          A practical modular monolith designed for a small team: one NestJS backend, one React SPA, one PostgreSQL database and a shared UI package. Verified source baseline:{' '}
          <code className="font-mono text-xs">{BASELINE_COMMIT.slice(0, 12)}</code> ({VERIFIED_DATE}).
        </p>

        <Card className="mt-8 border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">System context</CardTitle>
          </CardHeader>
          <CardContent>
            <svg viewBox="0 0 900 300" role="img" aria-label="System context diagram showing browser, reverse proxy, React SPA, NestJS API, PostgreSQL, Redis and private worker" className="w-full">
              <defs>
                <marker id="arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
                </marker>
              </defs>
              <rect x="10" y="110" width="110" height="60" rx="6" fill="#f8fafc" stroke="#94a3b8" />
              <text x="65" y="136" textAnchor="middle" fontSize="12" fontWeight="600">Visitor</text>
              <text x="65" y="153" textAnchor="middle" fontSize="10" fill="#475569">HTTPS</text>
              <line x1="120" y1="140" x2="165" y2="140" stroke="#64748b" markerEnd="url(#arch-arrow)" />

              <rect x="165" y="110" width="130" height="60" rx="6" fill="#fdf3ec" stroke="#c16a32" />
              <text x="230" y="136" textAnchor="middle" fontSize="12" fontWeight="600">Reverse proxy</text>
              <text x="230" y="153" textAnchor="middle" fontSize="10" fill="#7c4a2d">TLS · /api · headers</text>
              <line x1="295" y1="140" x2="340" y2="140" stroke="#64748b" markerEnd="url(#arch-arrow)" />

              <rect x="340" y="110" width="150" height="60" rx="6" fill="#eff6ff" stroke="#1e355c" />
              <text x="415" y="136" textAnchor="middle" fontSize="12" fontWeight="600">React SPA</text>
              <text x="415" y="153" textAnchor="middle" fontSize="10" fill="#475569">Static build</text>
              <line x1="490" y1="140" x2="535" y2="140" stroke="#64748b" markerEnd="url(#arch-arrow)" />

              <rect x="535" y="110" width="160" height="60" rx="6" fill="#eff6ff" stroke="#1e355c" />
              <text x="615" y="136" textAnchor="middle" fontSize="12" fontWeight="600">NestJS API</text>
              <text x="615" y="153" textAnchor="middle" fontSize="10" fill="#475569">Modular monolith</text>
              <line x1="695" y1="140" x2="745" y2="140" stroke="#64748b" markerEnd="url(#arch-arrow)" />

              <rect x="745" y="110" width="145" height="60" rx="6" fill="#ffffff" stroke="#94a3b8" />
              <text x="817" y="136" textAnchor="middle" fontSize="12" fontWeight="600">PostgreSQL</text>
              <text x="817" y="153" textAnchor="middle" fontSize="10" fill="#475569">Private · tenant scoped</text>

              <rect x="535" y="215" width="160" height="55" rx="6" fill="#ffffff" stroke="#94a3b8" />
              <text x="615" y="238" textAnchor="middle" fontSize="12" fontWeight="600">Redis + BullMQ worker</text>
              <text x="615" y="254" textAnchor="middle" fontSize="10" fill="#475569">Private process · cron jobs</text>
              <line x1="615" y1="170" x2="615" y2="215" stroke="#64748b" strokeDasharray="4 3" markerEnd="url(#arch-arrow)" />

              <rect x="340" y="215" width="150" height="55" rx="6" fill="#ffffff" stroke="#94a3b8" />
              <text x="415" y="238" textAnchor="middle" fontSize="12" fontWeight="600">Mock providers</text>
              <text x="415" y="254" textAnchor="middle" fontSize="10" fill="#475569">In-process · no network</text>
              <line x1="535" y1="242" x2="490" y2="242" stroke="#64748b" strokeDasharray="4 3" markerEnd="url(#arch-arrow)" />
            </svg>
          </CardContent>
        </Card>

        <h2 className="mt-12 text-xl font-semibold">Request flow</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {LAYERS.map((layer) => (
            <Card key={layer.title} className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">{layer.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-muted-foreground">{layer.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <h2 className="mt-12 text-xl font-semibold">Stock ledger &amp; double-entry accounting</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Inventory</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              Every receipt, issue, transfer, adjustment and count writes a <code className="font-mono">stock_movements</code> row with a source document reference. Rows in <code className="font-mono">stock_balances</code> track on-hand, reserved and weighted-average cost; availability is on-hand minus reserved. Reservations and deductions lock balance rows <code className="font-mono">FOR UPDATE</code>.
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Finance</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              Invoices, receipts, supplier bills, supplier payments and the simulated payment callback create balanced <code className="font-mono">journals</code> and <code className="font-mono">journal_lines</code> through shared services. Posted entries are never mutated; reversals create linked balancing journals. Reports derive directly from posted lines.
            </CardContent>
          </Card>
        </div>

        <h2 className="mt-12 text-xl font-semibold">Verified technology stack</h2>
        <div className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
          {TECH_STACK.map((row) => (
            <div key={row.group} className="grid gap-1 px-4 py-3 sm:grid-cols-[140px_1fr]">
              <span className="text-xs font-semibold">{row.group}</span>
              <span className="text-xs text-muted-foreground">{row.items}</span>
            </div>
          ))}
        </div>

        <Alert variant="info" title="Architecture boundary">
          Docker Compose is used only for local PostgreSQL, Redis and Mailpit. The application does not use microservices, Kubernetes, CQRS, event buses or separate databases per module.
        </Alert>

        <div className="mt-8 flex flex-wrap gap-4">
          <Link to="/features" className="text-sm font-medium text-primary hover:underline">← Module overview</Link>
          <Link to="/demo" className="text-sm font-medium text-primary hover:underline">Explore live demo →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
