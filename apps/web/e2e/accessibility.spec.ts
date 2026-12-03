import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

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
          nodes: v.nodes.slice(0, 10).map((n) => ({
            target: n.target,
            summary: n.failureSummary?.split('\n')[0],
          })),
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

test('authenticated list pages have no serious accessibility violations', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  for (const [url, label] of [
    ['/partners/customers', 'customers'],
    ['/procurement/purchase-orders', 'purchase orders'],
    ['/inventory/stock', 'stock overview'],
  ]) {
    await page.goto(url);
    await expect(page.getByRole('table').first()).toBeVisible();
    await scan(page, label);
  }
});
