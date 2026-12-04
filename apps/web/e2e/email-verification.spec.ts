import { expect, test } from '@playwright/test';

test('an invalid verification link shows a generic failure', async ({ page }) => {
  await page.goto('/verify-email?token=invalid-token-value');
  await expect(page.getByRole('heading', { name: 'Verify your email address' })).toBeVisible();

  await page.getByRole('button', { name: 'Verify email' }).click();

  await expect(page.getByText(/invalid or has expired/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to sign in' })).toBeVisible();
});

test('a link without a token cannot be submitted', async ({ page }) => {
  await page.goto('/verify-email');
  await expect(page.getByRole('button', { name: 'Verify email' })).toBeDisabled();
});
