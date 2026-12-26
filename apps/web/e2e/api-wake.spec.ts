import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('API wake gate', () => {
  test('wakes a sleeping API with an animated blocking dialog and then opens the app', async ({
    page,
  }) => {
    let healthCalls = 0;
    await page.route('**/api/v1/health/live', async (route) => {
      healthCalls += 1;
      if (healthCalls <= 2) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'error' }),
        });
        return;
      }
      await route.continue();
    });

    await page.goto('/demo');

    const dialog = page.getByRole('dialog', { name: 'Waking up the ForgeERP API' });
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(dialog.getByText('Sending a wake-up signal to the API server…')).toBeVisible();
    await expect(dialog.getByText(/Elapsed 0:0\d · Attempt \d/)).toBeVisible();
    await expect(dialog.locator('.forge-wake-progress-bar')).toBeVisible();
    await expect(dialog.locator('.forge-wake-ember').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close dialog' })).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();

    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const serious = axe.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(serious).toEqual([]);

    await expect(dialog).toHaveCount(0, { timeout: 20_000 });
    await expect(page).toHaveURL(/\/demo$/);
    await expect(page.getByRole('button', { name: 'Start interactive demo →' })).toBeVisible();
  });

  test('renders immediately without a wake dialog when the API is warm', async ({ page }) => {
    let healthCalls = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/health/live') healthCalls += 1;
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Manufacturing operations, connected end to end/i }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(healthCalls).toBeGreaterThanOrEqual(1);
  });

  test('reopens the dialog after a mid-session API failure and recovers without losing the page', async ({
    page,
  }) => {
    await page.goto('/demo');
    const startButton = page.getByRole('button', { name: 'Start interactive demo →' });
    await expect(startButton).toBeVisible();

    let startCalls = 0;
    await page.route('**/api/v1/demo/start', async (route) => {
      startCalls += 1;
      if (startCalls === 1) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 503, message: 'Service unavailable' }),
        });
        return;
      }
      await route.continue();
    });
    await page.route('**/api/v1/health/live', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1_200));
      await route.continue();
    });

    await startButton.click();

    const dialog = page.getByRole('dialog', { name: 'Waking up the ForgeERP API again' });
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(dialog.getByText(/back to sleep/i)).toBeVisible();
    // The demo page stays mounted behind the blocking dialog.
    await expect(page.locator('#demo-role')).toHaveCount(1);

    await expect(dialog).toHaveCount(0, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/demo$/);
    await expect(page.locator('#demo-role')).toBeVisible();

    // The recovered session can continue normally.
    await startButton.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/Portfolio demo/).first()).toBeVisible();

    await page.goto('/demo');
    await page.getByRole('button', { name: 'End demo session' }).click();
    await expect(page.getByRole('button', { name: 'Start interactive demo →' })).toBeVisible();
  });
});
