import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

const PUBLIC_ROUTES = ['/', '/features', '/architecture', '/demo'];

const ROUTES = [
  '/',
  '/features',
  '/architecture',
  '/demo',
  '/integrations',
  '/catalog/products',
  '/catalog/categories',
  '/partners/customers',
  '/partners/suppliers',
  '/inventory/stock',
  '/inventory/movements',
  '/inventory/reservations',
  '/procurement/requisitions',
  '/procurement/purchase-orders',
  '/procurement/goods-receipts',
  '/procurement/goods-issues',
  '/procurement/supplier-bills',
  '/procurement/supplier-returns',
  '/manufacturing/boms',
  '/manufacturing/work-orders',
  '/manufacturing/material-issues',
  '/manufacturing/outputs',
  '/sales/quotations',
  '/sales/orders',
  '/sales/deliveries',
  '/sales/returns',
  '/finance/accounts',
  '/finance/journals',
  '/finance/documents',
  '/finance/reports',
  '/finance/cash-flow',
  '/finance/reconciliations',
  '/finance/exchange-rates',
  '/notifications',
  '/audit',
  '/settings/organization',
  '/settings/organizations/new',
  '/settings/users',
  '/settings/roles',
  '/settings/units',
  '/settings/warehouses',
  '/settings/branches',
  '/crm/customers',
  '/hrm/employees',
  '/assets/fixed-assets',
  '/treasury/consolidation',
  '/compliance/statutory',
];

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  if (serious.length > 0) {
    console.error(
      `${label} accessibility violations:`,
      JSON.stringify(
        serious.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.slice(0, 5).map((n) => ({ target: n.target })),
        })),
        null,
        2,
      ),
    );
  }
  expect(serious, `${label} must have no serious/critical accessibility violations`).toEqual([]);
}

test('login page has no serious accessibility violations', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Sign in to ForgeERP')).toBeVisible();
  await scan(page, 'login');
});

for (const route of PUBLIC_ROUTES) {
  test(`anonymous ${route} has no serious accessibility violations`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('banner')).toBeVisible();
    await scan(page, `anonymous ${route}`);
  });
}

for (const route of ROUTES) {
  test(`${route} has no serious accessibility violations`, async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto(route);
    await expect(page.locator('main').first()).toBeVisible();
    await scan(page, route);
  });
}
