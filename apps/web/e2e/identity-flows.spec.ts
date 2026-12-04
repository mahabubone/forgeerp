import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

test('forgot-password page returns a generic response', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel('Email').fill('unknown@forgerp.local');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('If the account exists, a reset link has been sent.')).toBeVisible();
});

test('security and email settings pages are reachable', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/settings/security');
  await expect(page.getByRole('heading', { name: 'Security' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enroll authenticator' })).toBeVisible();

  await page.goto('/settings/email');
  await expect(page.getByRole('heading', { name: 'Email Settings' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save settings' })).toBeVisible();
});

test('email settings test recipient is validated', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/settings/email');
  await page.getByLabel('Test recipient').fill('not-an-email');
  await page.getByRole('button', { name: 'Send test' }).click();
  await expect(page.getByRole('alert')).toContainText(/recipient|match/i);
});
