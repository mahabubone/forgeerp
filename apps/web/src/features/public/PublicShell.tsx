import { Link, useRouterState } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { REPO_URL } from './content';

const NAV = [
  { label: 'Overview', to: '/' as const },
  { label: 'Features', to: '/features' as const },
  { label: 'Architecture', to: '/architecture' as const },
  { label: 'Demo', to: '/demo' as const },
];

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary text-sm font-bold text-primary-foreground"
      >
        F
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-sm bg-brand" />
      </span>
      <span className="text-base font-semibold tracking-tight text-foreground">
        ForgeERP{compact ? '' : <span className="ml-1.5 text-xs font-normal text-muted-foreground">/ Portfolio</span>}
      </span>
    </span>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="rounded focus-visible:outline-none">
            <BrandMark />
          </Link>
          <nav aria-label="Public navigation" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => {
              const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-secondary text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              GitHub
            </a>
            <Link
              to="/demo"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Explore live demo
            </Link>
          </div>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="public-menu"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-md border border-border p-2 text-sm md:hidden"
          >
            ☰
          </button>
        </div>
        {menuOpen ? (
          <nav id="public-menu" aria-label="Mobile navigation" className="border-t border-border bg-card px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/demo"
                onClick={() => setMenuOpen(false)}
                className="mt-1 rounded-md bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground"
              >
                Explore live demo
              </Link>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md px-3 py-2 text-sm text-muted-foreground"
              >
                GitHub repository
              </a>
            </div>
          </nav>
        ) : null}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
          <div className="space-y-2">
            <BrandMark compact />
            <p className="text-sm text-muted-foreground">
              Manufacturing &amp; business operations platform. A portfolio engineering project, not a commercial ERP product.
            </p>
          </div>
          <div className="space-y-2 text-sm">
            <h2 className="font-semibold">Project</h2>
            <div className="flex flex-col gap-1 text-muted-foreground">
              <Link to="/features" className="hover:text-foreground">Capabilities</Link>
              <Link to="/architecture" className="hover:text-foreground">Architecture</Link>
              <Link to="/demo" className="hover:text-foreground">Interactive demo</Link>
              <a href={`${REPO_URL}#readme`} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Documentation</a>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <h2 className="font-semibold">Demo safety</h2>
            <p className="text-muted-foreground">
              Portfolio demo — fictional Northstar Furniture Works data; no real transactions, messages, payment credentials or customer records.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
