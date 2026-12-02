import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';
const code = `UI-${Date.now().toString().slice(-6)}`;

test('creates a customer through the UI and verifies it in the list', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/partners/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();

  await page.getByRole('button', { name: 'New customer' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Code', { exact: true }).fill(code);
  await dialog.getByLabel('Name', { exact: true }).fill('UI Flow Partner');
  await dialog.getByRole('button', { name: 'Save customer' }).click();

  await expect(dialog).toBeHidden();

  await page.getByLabel('Search customers').fill(code);
  await expect(page.getByRole('table')).toContainText(code);
  await expect(page.getByRole('table')).toContainText('UI Flow Partner');
});
