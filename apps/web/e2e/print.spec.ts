import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

test('opens a print-friendly invoice view', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/finance/documents');
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Print / PDF' }).first().click();
  const popup = await popupPromise;
  await popup.waitForLoadState();

  await expect(popup.getByText('ForgeERP')).toBeVisible();
  await expect(popup.getByText('Sales Invoice')).toBeVisible();
});