import { expect, test } from '@playwright/test';

test('login screen matches its committed visual baseline', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Sign in to ForgeERP')).toBeVisible();
  // Deterministic screen: no live data, dates, or session state.
  await expect(page).toHaveScreenshot('login.png');
});
