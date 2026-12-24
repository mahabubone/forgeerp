import { expect, test } from '@playwright/test';

test('Integration Lab handles failure, delayed confirmation and read-only roles', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Start interactive demo →' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Portfolio demo').first()).toBeVisible();

  await page.goto('/integrations');
  await expect(page.getByText('SIMULATED PAYMENT — NO REAL MONEY MOVES')).toBeVisible();
  const invoiceValue = await page.locator('#lab-invoice option').nth(1).getAttribute('value');
  expect(invoiceValue).toBeTruthy();
  await page.locator('#lab-invoice').selectOption(invoiceValue!);

  // Failure scenario creates no successful settlement.
  await page.locator('#lab-scenario').selectOption('failure');
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByRole('cell', { name: 'FAILED' }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: 'SUCCEEDED' })).toHaveCount(0);

  // Pending scenario waits for a signed confirmation before settling once.
  await page.locator('#lab-scenario').selectOption('pending');
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByRole('cell', { name: 'AWAITING_CONFIRMATION' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Send signed confirmation' }).click();
  await expect(page.getByRole('cell', { name: 'SUCCEEDED' }).first()).toBeVisible();

  // Executive preset is read-only in the Integration Lab.
  await page.goto('/demo');
  await expect(page.getByText('Your active demo session')).toBeVisible();
  await page.getByRole('button', { name: 'Executive / Viewer' }).click();
  await expect(page.getByText(/Role:\s*executive/)).toBeVisible();
  await page.goto('/integrations');
  await expect(page.getByText('Payment transactions')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run scenario' })).toHaveCount(0);

  await page.goto('/demo');
  await expect(page.getByText('Your active demo session')).toBeVisible();
  await page.getByRole('button', { name: 'End demo session' }).click();
  await expect(page.getByRole('button', { name: 'Start interactive demo →' })).toBeVisible();
});
