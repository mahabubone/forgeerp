import { expect, test, type Page } from '@playwright/test';

const adminEmail = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const viewerEmail = 'viewer@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

async function signIn(page: Page, email = adminEmail, secret = password, expectSuccess = true) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(secret);
  await page.getByRole('button', { name: 'Sign in' }).click();
  // Wait for the session to resolve before subsequent navigation; otherwise
  // the auth guard can still be in its loading state.
  if (expectSuccess) {
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Business overview')).toBeVisible();
  }
}

test('rejects invalid credentials with a generic error and no session', async ({ page }) => {
  await signIn(page, adminEmail, 'definitely-not-the-password', false);

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Sign in failed')).toBeVisible();
  await expect(page.getByText('Invalid email or password.')).toBeVisible();
  // The error must not disclose which field was wrong.
  const body = await page.locator('body').innerText();
  expect(body).not.toMatch(/wrong password|user not found|unknown email/i);
});

test('blocks empty login submission with field validation', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Email is required.')).toBeVisible();
  await expect(page.getByText('Password is required.')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('unauthenticated deep link redirects to login instead of rendering data', async ({ page }) => {
  await page.goto('/partners/customers');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Sign in to ForgeERP')).toBeVisible();
});

test('surfaces a failed list request with a retry, not an empty happy state', async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/$/);

  await page.route('**/api/v1/customers**', (route) => {
    if (route.request().method() === 'GET') {
      return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Injected list failure' }) });
    }
    return route.continue();
  });

  await page.goto('/partners/customers');
  await expect(page.getByText('Unable to load this page')).toBeVisible();
  await expect(page.getByText('Injected list failure')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByText('No customers yet')).toHaveCount(0);
});

test('duplicate customer code keeps the form open and reports the conflict', async ({ page }) => {
  await signIn(page);

  await page.route('**/api/v1/customers', (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: 'Customer code already in use' }) });
    }
    return route.continue();
  });

  await page.goto('/partners/customers');
  await page.getByRole('button', { name: 'New customer' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Code', { exact: true }).fill('DUP-UI-1');
  await dialog.getByLabel('Name', { exact: true }).fill('Duplicate should fail');
  await dialog.getByRole('button', { name: 'Save customer' }).click();

  await expect(page.getByText('Customer code already in use')).toBeVisible();
  await expect(dialog).toBeVisible();
  const body = await page.locator('body').innerText();
  expect(body).not.toContain('was created');
});

test('read-only viewer has no create control and a direct write is rejected', async ({ page }) => {
  await signIn(page, viewerEmail);

  await page.goto('/partners/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New customer' })).toHaveCount(0);

  const status = await page.evaluate(async () => {
    const response = await fetch('/api/v1/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'FORBIDDEN-UI', name: 'Forbidden' }),
    });
    return response.status;
  });
  expect(status).toBe(403);
});

test('search with no matches shows an explicit no-results state', async ({ page }) => {
  await signIn(page);
  await page.goto('/partners/customers');

  await page.getByLabel('Search customers').fill('NO-SUCH-CUSTOMER-9F3A');
  await expect(page.getByText('No matching records')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Clear filters' })).toBeVisible();
});

test('print view with an unknown document id shows an error, not a blank page', async ({ page }) => {
  await signIn(page);
  await page.goto('/print?docType=sales_invoice&id=00000000-0000-4000-8000-000000000000');

  await expect(page.getByText('Unable to load this page')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('signing out invalidates the session for later protected navigation', async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/$/);

  await page.locator('header summary').click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/partners/customers');
  await expect(page).toHaveURL(/\/login$/);
});
