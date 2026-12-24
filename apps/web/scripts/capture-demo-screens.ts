// Capture one representative screen per ForgeERP module for the demo pack.
// Requires the API on :3000 and web on :5173 with seed data loaded.
// Usage: pnpm demo:screens
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const base = process.env.WEB_BASE_URL ?? 'http://localhost:5173';
const dir = fileURLToPath(new URL('../../../docs/demo/screenshots', import.meta.url));
const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

const screens: Array<[string, string]> = [
  ['01-login', '/login'],
  ['02-overview', '/'],
  ['03-products', '/catalog/products'],
  ['04-customers', '/partners/customers'],
  ['05-suppliers', '/partners/suppliers'],
  ['06-stock-overview', '/inventory/stock'],
  ['07-reservations', '/inventory/reservations'],
  ['08-purchase-orders', '/procurement/purchase-orders'],
  ['09-goods-receipts', '/procurement/goods-receipts'],
  ['10-supplier-bills', '/procurement/supplier-bills'],
  ['11-boms', '/manufacturing/boms'],
  ['12-work-orders', '/manufacturing/work-orders'],
  ['13-sales-orders', '/sales/orders'],
  ['14-deliveries', '/sales/deliveries'],
  ['15-invoices-payments', '/finance/documents'],
  ['16-journals', '/finance/journals'],
  ['17-finance-reports', '/finance/reports'],
  ['18-cash-flow', '/finance/cash-flow'],
  ['19-customer-360', '/crm/customers'],
  ['20-employees', '/hrm/employees'],
  ['21-fixed-assets', '/assets/fixed-assets'],
  ['22-consolidation', '/treasury/consolidation'],
  ['23-statutory-drafts', '/compliance/statutory'],
  ['24-notifications', '/notifications'],
  ['25-audit-history', '/audit'],
  ['26-email-settings', '/settings/email'],
];

mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

for (const [index, [name, path]] of screens.entries()) {
  await page.goto(`${base}${path}`);
  await page.locator('main').first().waitFor({ state: 'visible', timeout: 20_000 });
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(250);

  if (index === 0) {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/$/);
  }

  await page.screenshot({ path: join(dir, `${name}.png`), animations: 'disabled' });
  console.log(`captured ${name}`);
}

await browser.close();
