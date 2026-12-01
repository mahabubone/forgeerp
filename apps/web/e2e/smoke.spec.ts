import { expect, test } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

test('signs in and shows the seeded organization overview', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Sign in to ForgeERP')).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Business overview')).toBeVisible();
  await expect(page.getByText('Northstar Furniture Works').first()).toBeVisible();
});

test('shows the notifications page after sign-in', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole('link', { name: 'Notifications' }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
});

test('shows the stock overview with the incoming column', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.getByRole('link', { name: 'Stock Overview' }).click();
  await expect(page).toHaveURL(/\/inventory\/stock$/);
  await expect(page.getByRole('columnheader', { name: 'Incoming (expected)' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Available' })).toBeVisible();
});