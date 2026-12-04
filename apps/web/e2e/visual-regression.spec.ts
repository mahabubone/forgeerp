import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

test('login screen matches its committed visual baseline', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Sign in to ForgeERP')).toBeVisible();
  await expect(page).toHaveScreenshot('login.png');
});

test('login failure state matches its committed visual baseline', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid email or password.')).toBeVisible();
  await expect(page).toHaveScreenshot('login-error.png');
});

test('list error state matches its committed visual baseline', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.route('**/api/v1/products**', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Injected products failure' }) }),
  );
  await page.goto('/catalog/products');
  await expect(page.getByText('Unable to load this page')).toBeVisible();
  await expect(page.locator('main').first()).toHaveScreenshot('list-error.png');
});
