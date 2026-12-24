import { expect, test } from '@playwright/test';

test('public showcase leads to an isolated demo and simulated payment', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Manufacturing operations, connected end to end/i })).toBeVisible();
  await page.getByRole('link', { name: 'Explore live demo →' }).first().click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByText('SIMULATED PAYMENT — NO REAL MONEY MOVES')).toBeVisible();

  await page.getByRole('button', { name: 'Start interactive demo →' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/Portfolio demo/).first()).toBeVisible();
  await expect(page.getByText('Business overview')).toBeVisible();

  // Integration Lab is reachable with the least-privilege Demo Administrator role.
  await page.getByRole('link', { name: 'Integration Lab', exact: true }).click();
  await expect(page).toHaveURL(/\/integrations$/);
  await expect(page.getByText('Mock mode active')).toBeVisible();
  await expect(page.getByText('SIMULATED PAYMENT — NO REAL MONEY MOVES')).toBeVisible();

  const invoice = page.locator('#lab-invoice option').nth(1);
  const invoiceValue = await invoice.getAttribute('value');
  expect(invoiceValue).toBeTruthy();
  await page.locator('#lab-invoice').selectOption(invoiceValue!);
  await expect(page.locator('#lab-amount')).not.toHaveValue('');
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page.getByText('Simulated payment request processed.')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'SUCCEEDED' }).first()).toBeVisible();

  // End the demo session and confirm the session controls disappear.
  await page.goto('/demo');
  await expect(page.getByText('Your active demo session')).toBeVisible();
  await page.getByRole('button', { name: 'End demo session' }).click();
  await expect(page.getByRole('button', { name: 'Start interactive demo →' })).toBeVisible();
});
