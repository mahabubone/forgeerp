import { Link } from '@tanstack/react-router';
import { Card, CardContent, CardHeader, CardTitle } from '@forgerp/ui';
import { PublicShell } from './PublicShell';
import { INTEGRITY_RULES, MODULES, WORKFLOW_STEPS } from './content';

export function FeaturesPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">Product capabilities</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Modules and business workflows</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Every module shares one PostgreSQL schema, one organization context and one permission model. Documents move through explicit states and leave traceable inventory and accounting effects.
        </p>

        <h2 className="mt-12 text-xl font-semibold">Core journey</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-5">
          {WORKFLOW_STEPS.map((step) => (
            <li key={step.step} className="rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs font-semibold text-brand">{step.step}</span>
              <h3 className="mt-1 text-sm font-semibold">{step.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{step.detail}</p>
              <p className="mt-3 break-words font-mono text-[10px] text-muted-foreground">{step.evidence}</p>
            </li>
          ))}
        </ol>

        <h2 className="mt-14 text-xl font-semibold">Module map</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {MODULES.map((module) => (
            <Card key={module.name} className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{module.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">{module.summary}</p>
                <Link to={module.route} className="text-xs font-medium text-primary hover:underline">
                  Inspect in demo →
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <h2 className="mt-14 text-xl font-semibold">Data integrity guarantees</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {INTEGRITY_RULES.map((rule) => (
            <li key={rule} className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
              {rule}
            </li>
          ))}
        </ul>

        <div className="mt-12 rounded-lg border border-brand/30 bg-brand-soft/60 p-6">
          <h2 className="text-lg font-semibold">Try the journey yourself</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Start an isolated demo workspace and follow procurement → production → sales → simulated payment → reports.
          </p>
          <Link
            to="/demo"
            className="mt-4 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Explore live demo →
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
