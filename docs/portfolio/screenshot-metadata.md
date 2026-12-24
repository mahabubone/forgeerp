# Screenshot Metadata

All screenshots are real captures from the local running application seeded via `pnpm db:seed`.

- **Regeneration command:** `pnpm demo:screens` (requires API on `:3000` and web on `:5173` with seed data loaded). It writes 26 module captures to `docs/demo/screenshots/`.
- **Public landing capture:** Playwright headless Chrome at 1440×900 on `/` → `docs/demo/screenshots/27-public-landing.png`.
- **Web-served copies:** `apps/web/public/screenshots/` contains the 5 screenshots displayed on the landing page (`02-overview`, `06-stock-overview`, `08-purchase-orders`, `12-work-orders`, `15-invoices-payments`) plus `27-public-landing.png` for README.
- **Visual regression baselines:** `apps/web/e2e/visual-regression.spec.ts-snapshots/` (`login-linux.png`, `login-error-linux.png`, `list-error-linux.png`); refreshed on 2026-12-24 after the shared design-token update.
- **Refresh rule:** after any UI/design-token change, re-run `pnpm demo:screens`, copy current captures into `apps/web/public/screenshots/`, and re-run the Playwright visual-regression suite.
