import { expect, test, type Page } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
}

async function failPost(page: Page, path: string, status: number, message: string) {
  await page.route(`**/api/v1${path}`, (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ message }) });
    }
    return route.continue();
  });
}

test('employee duplicate code is reported without false success', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/employees', 409, 'Employee code already in use');
  await page.goto('/hrm/employees');
  await page.locator('#emp-code').fill('DUP-1');
  await page.locator('#emp-name').fill('Duplicate');
  await page.getByRole('button', { name: 'Add employee' }).click();
  await expect(page.getByText('Employee code already in use')).toBeVisible();
  const body = await page.locator('body').innerText();
  expect(body).not.toContain('was created');
});

test('fixed asset invalid cost is rejected', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/fixed-assets', 400, 'Cost must be a positive decimal');
  await page.goto('/assets/fixed-assets');
  await page.locator('#fa-code').fill('FA-INVALID');
  await page.locator('#fa-name').fill('Invalid Asset');
  await page.locator('#fa-cost').fill('not-a-number');
  await page.locator('#fa-life').fill('12');
  await page.getByRole('button', { name: 'Add asset' }).click();
  await expect(page.getByText('Cost must be a positive decimal')).toBeVisible();
});

test('exchange rate with non-positive rate is rejected', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/exchange-rates', 400, 'Rate must be a positive decimal');
  await page.goto('/finance/exchange-rates');
  await page.locator('#fx-from').fill('USD');
  await page.locator('#fx-to').fill('BDT');
  await page.locator('#fx-rate').fill('0');
  await page.getByRole('button', { name: 'Save rate' }).click();
  await expect(page.getByText('Rate must be a positive decimal')).toBeVisible();
});

test('branch duplicate code is reported without false success', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/branches', 409, 'Branch code already in use');
  await page.goto('/settings/branches');
  await page.locator('#branch-code').fill('DUPBR');
  await page.locator('#branch-name').fill('Duplicate Branch');
  await page.getByRole('button', { name: 'Add branch' }).click();
  await expect(page.getByText('Branch code already in use')).toBeVisible();
  const body = await page.locator('body').innerText();
  expect(body).not.toContain('was created');
});

test('warehouse duplicate code is reported in the dialog', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/warehouses', 409, 'Warehouse code already in use');
  await page.goto('/settings/warehouses');
  await page.getByRole('button', { name: 'New warehouse' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#warehouse-code').fill('DUPWH');
  await dialog.locator('#warehouse-name').fill('Duplicate Warehouse');
  await dialog.getByRole('button', { name: 'Save warehouse' }).click();
  await expect(dialog.getByText('Warehouse code already in use')).toBeVisible();
});

test('supplier duplicate code is reported in the dialog', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/suppliers', 409, 'Supplier code already in use');
  await page.goto('/partners/suppliers');
  await page.getByRole('button', { name: 'New supplier' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#supplier-code').fill('DUPSUP');
  await dialog.locator('#supplier-name').fill('Duplicate Supplier');
  await dialog.getByRole('button', { name: 'Save supplier' }).click();
  await expect(dialog.getByText('Supplier code already in use')).toBeVisible();
});

test('journal create failure stays on the form with an error', async ({ page }) => {
  await signIn(page);
  await failPost(page, '/journals', 400, 'Each line must have either a debit or a credit');
  await page.goto('/finance/journals');
  await page.locator('#je-date').fill('2026-12-01');
  await page.locator('#je-debit').selectOption({ index: 1 });
  await page.locator('#je-credit').selectOption({ index: 1 });
  await page.locator('#je-amount').fill('10');
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByText('Each line must have either a debit or a credit')).toBeVisible();
});
