import { Link } from '@tanstack/react-router';
import { Alert, Badge, Card, CardContent, CardHeader, CardTitle } from '@forgerp/ui';
import { PublicShell } from './PublicShell';
import {
  BASELINE_COMMIT,
  INTEGRITY_RULES,
  MODULES,
  REPO_URL,
  TECH_STACK,
  VERIFIED_DATE,
  WORKFLOW_STEPS,
} from './content';

const SCREENSHOTS = [
  { src: '/screenshots/02-overview.png', title: 'Business overview', caption: 'KPIs derived from scoped database aggregates' },
  { src: '/screenshots/08-purchase-orders.png', title: 'Procurement', caption: 'Explicit document states and traceable receipts' },
  { src: '/screenshots/12-work-orders.png', title: 'Manufacturing', caption: 'BOM expansion, material issues and output' },
  { src: '/screenshots/15-invoices-payments.png', title: 'Invoices & payments', caption: 'Posted invoices, receipts and balanced journals' },
  { src: '/screenshots/06-stock-overview.png', title: 'Inventory', caption: 'On-hand, reserved and available stock with movements' },
];

export function LandingPage() {
  return (
    <PublicShell>
      {/* Hero */}
      <section className="border-b border-border bg-gradient-to-b from-secondary/60 to-background">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-24">
          <div className="space-y-6">
            <Badge variant="info">Portfolio engineering project · Fictional demo business</Badge>
            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Manufacturing operations, connected end to end.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
              ForgeERP is a manufacturing-first ERP and business operations platform. Follow a fictional
              Bangladeshi furniture maker — <strong className="font-semibold text-foreground">Northstar Furniture Works</strong> —
              from raw-material procurement through production, sales, simulated payment collection and financial reporting.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/demo"
                className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Explore live demo →
              </Link>
              <Link
                to="/architecture"
                className="inline-flex items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
              >
                See the architecture
              </Link>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-2 py-2.5 text-sm font-medium text-primary hover:underline"
              >
                GitHub repository
              </a>
            </div>
            <p className="text-xs text-muted-foreground">
              BDT · Asia/Dhaka · Modular NestJS monolith · React SPA · PostgreSQL
            </p>
          </div>

          <Card className="overflow-hidden border-border shadow-sm">
            <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Connected business narrative
              </span>
              <Badge variant="success">Live seeded data</Badge>
            </div>
            <CardContent className="space-y-3 bg-card p-5">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="flex gap-3 border-l-2 border-brand/40 pl-3">
                  <span className="font-mono text-xs font-semibold text-brand">{item.step}</span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.evidence}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Real screenshots */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="screens-heading">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">The application</p>
            <h2 id="screens-heading" className="mt-1 text-2xl font-semibold tracking-tight">
              Real screens from the running ERP
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Data-dense operational screens built with one shared design system — no mock UI. Captures are taken from the seeded demo build.
            </p>
          </div>
          <Link to="/demo" className="text-sm font-medium text-primary hover:underline">
            Try these workflows →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SCREENSHOTS.map((shot) => (
            <figure key={shot.src} className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
              <img
                src={shot.src}
                alt={`${shot.title} — ${shot.caption}`}
                loading="lazy"
                className="h-44 w-full border-b border-border object-cover object-top"
              />
              <figcaption className="p-3">
                <p className="text-sm font-semibold">{shot.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{shot.caption}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Capability grid */}
      <section className="border-y border-border bg-card" aria-labelledby="modules-heading">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Capabilities</p>
          <h2 id="modules-heading" className="mt-1 text-2xl font-semibold tracking-tight">
            One coherent operational system
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MODULES.map((module) => (
              <Card key={module.name} className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{module.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs leading-relaxed text-muted-foreground">{module.summary}</p>
                  <Link to={module.route} className="text-xs font-medium text-primary hover:underline">
                    Open in demo →
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Engineering highlights and architecture diagram */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="engineering-heading">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Engineering</p>
          <h2 id="engineering-heading" className="mt-1 text-2xl font-semibold tracking-tight">
            Practical architecture, enforced data integrity
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            A modular monolith with a direct request path, transactional stock and accounting workflows, and explicit tenant authorization.
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Request path &amp; boundaries</CardTitle>
            </CardHeader>
            <CardContent>
              <svg viewBox="0 0 520 250" role="img" aria-label="Diagram: React SPA to NestJS REST API to feature services to Drizzle and PostgreSQL, with Redis worker" className="w-full">
                <defs>
                  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
                  </marker>
                </defs>
                <rect x="10" y="20" width="140" height="52" rx="6" fill="#eff6ff" stroke="#1e355c" />
                <text x="80" y="43" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1e355c">React + Vite SPA</text>
                <text x="80" y="59" textAnchor="middle" fontSize="10" fill="#475569">TanStack Router / Query</text>
                <line x1="150" y1="46" x2="200" y2="46" stroke="#64748b" markerEnd="url(#arrow)" />
                <rect x="200" y="20" width="150" height="52" rx="6" fill="#eff6ff" stroke="#1e355c" />
                <text x="275" y="43" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1e355c">NestJS REST API</text>
                <text x="275" y="59" textAnchor="middle" fontSize="10" fill="#475569">AuthGuard · RBAC · CSRF</text>
                <line x1="350" y1="46" x2="400" y2="46" stroke="#64748b" markerEnd="url(#arrow)" />
                <rect x="400" y="20" width="110" height="52" rx="6" fill="#fdf3ec" stroke="#c16a32" />
                <text x="455" y="43" textAnchor="middle" fontSize="12" fontWeight="600" fill="#9a4d21">Feature services</text>
                <text x="455" y="59" textAnchor="middle" fontSize="10" fill="#7c4a2d">23 modules</text>

                <line x1="455" y1="72" x2="455" y2="115" stroke="#64748b" markerEnd="url(#arrow)" />
                <rect x="350" y="115" width="160" height="52" rx="6" fill="#ffffff" stroke="#94a3b8" />
                <text x="430" y="138" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0f172a">Drizzle ORM</text>
                <text x="430" y="154" textAnchor="middle" fontSize="10" fill="#475569">Transactions · Row locks</text>
                <line x1="350" y1="141" x2="300" y2="141" stroke="#64748b" markerEnd="url(#arrow)" />
                <rect x="170" y="115" width="130" height="52" rx="6" fill="#ffffff" stroke="#94a3b8" />
                <text x="235" y="138" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0f172a">PostgreSQL</text>
                <text x="235" y="154" textAnchor="middle" fontSize="10" fill="#475569">94 tables · 34 migrations</text>

                <rect x="10" y="195" width="240" height="44" rx="6" fill="#ffffff" stroke="#94a3b8" />
                <text x="130" y="213" textAnchor="middle" fontSize="11" fontWeight="600" fill="#0f172a">BullMQ worker (private process)</text>
                <text x="130" y="229" textAnchor="middle" fontSize="10" fill="#475569">Cleanup · reports · backups · verify</text>
                <line x1="275" y1="167" x2="275" y2="195" stroke="#64748b" strokeDasharray="4 3" markerEnd="url(#arrow)" />
                <text x="285" y="185" fontSize="10" fill="#64748b">Redis queue</text>
              </svg>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Non-negotiable integrity rules</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
                {INTEGRITY_RULES.map((rule) => (
                  <li key={rule} className="flex gap-2">
                    <span aria-hidden="true" className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Stack + integration simulator */}
      <section className="border-y border-border bg-card" aria-labelledby="stack-heading">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Technology</p>
            <h2 id="stack-heading" className="mt-1 text-2xl font-semibold tracking-tight">
              Verified stack, no speculative infrastructure
            </h2>
            <div className="mt-6 divide-y divide-border rounded-lg border border-border">
              {TECH_STACK.map((row) => (
                <div key={row.group} className="grid gap-1 px-4 py-3 sm:grid-cols-[130px_1fr]">
                  <span className="text-xs font-semibold text-foreground">{row.group}</span>
                  <span className="text-xs text-muted-foreground">{row.items}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Simulated integrations</p>
            <h2 className="text-2xl font-semibold tracking-tight">Provider boundaries without real providers</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              The Integration Lab demonstrates how invoice collection integrates with a payment provider: signed webhook callbacks,
              HMAC verification, idempotent event processing and exactly-once settlement through existing finance services.
              Success, pending, failure, timeout, duplicate callback and invalid signature scenarios are all reproducible.
            </p>
            <Alert variant="warning" title="SIMULATED PAYMENT — NO REAL MONEY MOVES">
              Demo mode defaults to mock providers and fails closed if a real payment, SMS or email provider is configured.
              No card data, credentials or real messages are ever handled.
            </Alert>
            <Link to="/demo" className="inline-flex text-sm font-medium text-primary hover:underline">
              Open the Integration Lab in the demo →
            </Link>
          </div>
        </div>
      </section>

      {/* Quality evidence & safety */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="quality-heading">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Evidence &amp; scope</p>
          <h2 id="quality-heading" className="mt-1 text-2xl font-semibold tracking-tight">
            Verified locally, honestly scoped
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Automated verification</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Baseline executed on {VERIFIED_DATE} at commit <code className="font-mono">{BASELINE_COMMIT.slice(0, 12)}</code>.</p>
              <p>Unit, integration, API, workflow E2E and browser suites, contract check, coverage and production build pass. See <code className="font-mono">docs/portfolio/audit-report.md</code> for exact counts and commands.</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Interactive demo safety</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Each visitor receives an isolated, time-limited Northstar-style workspace with a least-privilege role preset. Active sessions are capped and expired workspaces are cleaned up automatically.</p>
              <p>No public self-registration, real customer data or shared admin credentials.</p>
            </CardContent>
          </Card>
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Limitations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Portfolio/demo release only — not certified, legally compliant or production-ready for paying customers. Statutory filings are draft working papers; bank feeds and payroll are deferred.</p>
              <p>See <code className="font-mono">docs/portfolio/known-limitations.md</code>.</p>
            </CardContent>
          </Card>
        </div>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link to="/demo" className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90">
            Start the interactive demo →
          </Link>
          <a
            href={`${REPO_URL}#readme`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
          >
            Read the documentation
          </a>
        </div>
      </section>
    </PublicShell>
  );
}
