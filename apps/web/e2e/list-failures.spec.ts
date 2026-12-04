import { expect, test, type Page } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

const CASES = [
  { route: '/catalog/products', endpoint: '/products' },
  { route: '/catalog/categories', endpoint: '/categories' },
  { route: '/partners/suppliers', endpoint: '/suppliers' },
  { route: '/procurement/requisitions', endpoint: '/purchase-requisitions' },
  { route: '/procurement/goods-issues', endpoint: '/goods-issues' },
  { route: '/procurement/supplier-bills', endpoint: '/supplier-bills' },
  { route: '/sales/quotations', endpoint: '/quotations' },
  { route: '/sales/deliveries', endpoint: '/deliveries' },
  { route: '/finance/journals', endpoint: '/journals' },
  { route: '/finance/accounts', endpoint: '/accounts' },
  { route: '/hrm/employees', endpoint: '/employees' },
  { route: '/assets/fixed-assets', endpoint: '/fixed-assets' },
  { route: '/treasury/consolidation', endpoint: '/consolidation-groups' },
];

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Business overview')).toBeVisible();
}

for (const { route, endpoint } of CASES) {
  test(`${route} shows an error state when ${endpoint} fails`, async ({ page }) => {
    await signIn(page);
    await page.route(`**/api/v1${endpoint}**`, (routeRequest) =>
      routeRequest.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: `Injected ${endpoint} failure` }),
      }),
    );

    await page.goto(route);
    await expect(page.getByText('Unable to load this page')).toBeVisible();
    await expect(page.getByRole('alert')).toBeVisible();
  });
}
