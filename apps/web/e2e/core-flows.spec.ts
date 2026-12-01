import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

async function signIn(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('procurement purchase orders page loads', async ({ page }) => {
  await signIn(page);
  await page.goto('/procurement/purchase-orders');
  await expect(page.getByRole('heading', { name: 'Purchase Orders' })).toBeVisible();
});

test('sales orders page loads and lists orders', async ({ page }) => {
  await signIn(page);
  await page.goto('/sales/orders');
  await expect(page.getByRole('heading', { name: 'Sales Orders' })).toBeVisible();
  await expect(page.getByRole('table').first()).toBeVisible();
});

test('finance cash flow page shows classified totals', async ({ page }) => {
  await signIn(page);
  await page.goto('/finance/cash-flow');
  await expect(page.getByRole('heading', { name: 'Cash Flow' })).toBeVisible();
  await expect(page.getByText('Net change in cash')).toBeVisible();
});

test('bank reconciliations page loads', async ({ page }) => {
  await signIn(page);
  await page.goto('/finance/reconciliations');
  await expect(page.getByRole('heading', { name: 'Bank Reconciliations' })).toBeVisible();
});

test('customer returns page loads', async ({ page }) => {
  await signIn(page);
  await page.goto('/sales/returns');
  await expect(page.getByRole('heading', { name: 'Customer Returns' })).toBeVisible();
});