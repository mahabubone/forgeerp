import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

test('statutory drafts expose evidence and a no-compliance-claim banner', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/compliance/statutory');
  await expect(page.getByText(/does not claim statutory compliance/)).toBeVisible();

  await page.getByLabel('Period (YYYY-MM)').fill('2026-11');
  await page.getByRole('button', { name: 'Generate draft' }).click();
  await expect(page.getByRole('row', { name: /vat 2026-11/i })).toBeVisible();

  await page.getByRole('button', { name: 'Evidence' }).first().click();
  await expect(page.getByText(/source lines/)).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV' }).first().click();
  expect((await download).suggestedFilename()).toMatch(/statutory-working-paper-.*\.csv/);
});
