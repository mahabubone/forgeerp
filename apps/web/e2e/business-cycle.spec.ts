import { expect, test, type Page } from '@playwright/test';

const email = process.env.DEMO_ADMIN_EMAIL ?? 'admin@forgerp.local';
const password = process.env.DEMO_ADMIN_PASSWORD ?? 'change-me';

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Business overview')).toBeVisible();
}

async function listNumbers(page: Page, url: string): Promise<string[]> {
  await page.goto(url);
  const rows = page.locator('table tbody tr');
  await expect(rows.first()).toBeVisible();
  const numbers: string[] = [];
  for (let i = 0; i < (await rows.count()); i += 1) {
    numbers.push((await rows.nth(i).locator('td').first().innerText()).trim());
  }
  return numbers;
}

async function newRowNumbers(page: Page, url: string, before: string[]): Promise<string[]> {
  let current: string[] = [];
  await expect
    .poll(async () => {
      current = await listNumbers(page, url);
      return current.filter((number) => !before.includes(number)).length;
    })
    .toBeGreaterThan(0);
  return current.filter((number) => !before.includes(number));
}

test('procurement → production → sales → finance cycle with failure injections', async ({ page }) => {
  test.setTimeout(180000);
  await signIn(page);

  // Finance posting needs an open period for today (2026-12).
  await page.goto('/finance/accounts');
  if ((await page.getByText('2026-12', { exact: true }).count()) === 0) {
    await page.locator('#per-code').fill('2026-12');
    await page.locator('#per-start').fill('2026-12-01');
    await page.locator('#per-end').fill('2026-12-31');
    await page.getByRole('button', { name: 'Create period' }).click();
    await expect(page.getByText('2026-12', { exact: true })).toBeVisible();
  }

  // 1. Purchase order -> submit -> approve -> mark sent.
  const poBefore = await listNumbers(page, '/procurement/purchase-orders');
  await expect(page.getByLabel('Supplier')).toBeVisible();
  await page.getByLabel('Supplier').selectOption({ label: 'DEMO-SUP' });
  await page.getByLabel('Warehouse').selectOption({ label: 'RAW' });
  await page.getByLabel('Product').selectOption({ label: 'DEMO-BOARD' });
  await page.getByLabel('Quantity').fill('20');
  await page.getByLabel('Unit price').fill('10');
  await page.getByRole('button', { name: 'Create order' }).click();
  const [poNumber] = await newRowNumbers(page, '/procurement/purchase-orders', poBefore);
  expect(poNumber).toBeTruthy();

  await page.getByText(poNumber, { exact: true }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('button', { name: 'Mark sent' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark sent' }).click();

  // 2. Goods receipt: over-receipt must fail, then a valid receipt posts.
  const receiptBefore = await listNumbers(page, '/procurement/goods-receipts');
  await page.getByLabel('Purchase order').selectOption({ label: poNumber });
  await page.getByLabel('Order line').selectOption({ index: 1 });
  await page.getByLabel('Received').fill('999.000001');
  await page.getByLabel('Accepted').fill('999');
  await page.getByLabel('Rejected').fill('0.000001');
  await expect(page.getByLabel('Received')).toHaveValue('999.000001');
  await expect(page.getByRole('button', { name: 'Create receipt' })).toBeEnabled();
  await page.getByRole('button', { name: 'Create receipt' }).click();
  const [overReceiptNumber] = await newRowNumbers(page, '/procurement/goods-receipts', receiptBefore);
  expect(overReceiptNumber).toBeTruthy();
  const overRow = page.getByRole('row', { name: new RegExp(overReceiptNumber) });
  await overRow.getByRole('button', { name: 'Post' }).click();
  await expect(page.getByText(/exceeds the remaining order quantity/)).toBeVisible();
  await expect(overRow).toContainText('Draft');

  await page.getByLabel('Purchase order').selectOption({ label: poNumber });
  await page.getByLabel('Order line').selectOption({ index: 1 });
  await page.getByLabel('Received').fill('20');
  await page.getByLabel('Accepted').fill('19.999999');
  await page.getByLabel('Rejected').fill('0.000001');
  await page.getByRole('button', { name: 'Create receipt' }).click();
  const [receiptNumber] = await newRowNumbers(page, '/procurement/goods-receipts', [...receiptBefore, overReceiptNumber]);
  expect(receiptNumber).toBeTruthy();
  await page.getByRole('row', { name: new RegExp(receiptNumber) }).getByRole('button', { name: 'Post' }).click();

  // 3. Work order: release, start, over-issue rejected, then valid issue and output.
  const woBefore = await listNumbers(page, '/manufacturing/work-orders');
  await expect(page.getByLabel('Product')).toBeVisible();
  await page.getByLabel('Product').selectOption({ label: 'DEMO-DESK' });
  await page.getByLabel('Active BOM').selectOption({ index: 1 });
  await page.getByLabel('Planned quantity').fill('2');
  await page.getByLabel('Source warehouse').selectOption({ label: 'RAW' });
  await page.getByLabel('Output warehouse').selectOption({ label: 'RAW' });
  await page.getByRole('button', { name: 'Create work order' }).click();
  const [woNumber] = await newRowNumbers(page, '/manufacturing/work-orders', woBefore);
  expect(woNumber).toBeTruthy();

  await page.getByText(woNumber, { exact: true }).click();
  await page.getByRole('button', { name: 'Release' }).click();
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();

  await page.getByLabel('Requirement').selectOption({ index: 1 });
  await page.getByLabel('Issue quantity').fill('999999');
  await page.getByRole('button', { name: 'Issue', exact: true }).click();
  await expect(page.getByText(/Insufficient available quantity/)).toBeVisible();

  await page.getByLabel('Issue quantity').fill('4');
  await page.getByRole('button', { name: 'Issue', exact: true }).click();
  await expect(page.getByText('4.000000').first()).toBeVisible();
  await page.getByLabel('Output quantity').fill('2');
  await page.getByRole('button', { name: 'Record output' }).click();

  // 4. Sales order: confirm, over-delivery rejected, then delivery posted.
  const soBefore = await listNumbers(page, '/sales/orders');
  await page.getByLabel('Customer').selectOption({ label: 'DEMO-CUST' });
  await page.getByLabel('Warehouse').selectOption({ label: 'RAW' });
  await page.getByLabel('Product').selectOption({ label: 'DEMO-DESK' });
  await page.getByLabel('Quantity').fill('1');
  await page.getByLabel('Unit price').fill('175');
  await page.getByRole('button', { name: 'Create order' }).click();
  const [soNumber] = await newRowNumbers(page, '/sales/orders', soBefore);
  expect(soNumber).toBeTruthy();

  await page.getByText(soNumber, { exact: true }).click();
  await page.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('button', { name: 'Confirm' })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm' }).click();

  await page.getByLabel('Order line').selectOption({ index: 1 });
  await page.getByLabel('Delivery quantity').fill('99');
  await page.getByRole('button', { name: 'Create delivery' }).click();
  await expect(page.getByText(/Delivery quantity exceeds the remaining order quantity/)).toBeVisible();

  await page.getByLabel('Delivery quantity').fill('1');
  await page.getByRole('button', { name: 'Create delivery' }).click();
  const deliveryRow = page.getByRole('row', { name: /DN-/ }).filter({ has: page.getByRole('button', { name: 'Post' }) }).first();
  await expect(deliveryRow).toBeVisible();
  await deliveryRow.getByRole('button', { name: 'Post' }).click();

  // 5. Invoice and receipt, both posted.
  await page.goto('/finance/documents');
  await page.getByLabel('Customer').selectOption({ label: 'DEMO-CUST' });
  await page.getByLabel('Delivered').selectOption({ index: 1 });
  await page.getByLabel('Line').selectOption({ index: 1 });
  await page.getByLabel('Quantity').fill('1');
  await page.getByLabel('Unit price').fill('175');
  await page.getByRole('button', { name: 'Create invoice' }).click();
  const invoiceRow = page.getByRole('row', { name: /INV-/ }).filter({ has: page.getByRole('button', { name: 'Post' }) }).first();
  await expect(invoiceRow).toBeVisible();
  const invoiceNumber = (await invoiceRow.locator('td').first().innerText()).trim();
  await invoiceRow.getByRole('button', { name: 'Post' }).click();

  await page.getByRole('button', { name: 'Receipts' }).click();
  await page.getByLabel('Customer').selectOption({ label: 'DEMO-CUST' });
  await page.getByLabel('Amount').fill('175');
  await page.getByLabel('Cash account').selectOption({ label: 'CASH' });
  await page.getByLabel('Allocate to invoice').selectOption({ label: invoiceNumber });
  await page.getByRole('button', { name: 'Create receipt' }).click();
  const receiptRow = page.getByRole('row', { name: /RCP-/ }).filter({ has: page.getByRole('button', { name: 'Post' }) }).first();
  await expect(receiptRow).toBeVisible();
  await receiptRow.getByRole('button', { name: 'Post' }).click();
});

test('duplicate purchase-order submission creates only one order', async ({ page }) => {
  await signIn(page);
  await page.goto('/procurement/purchase-orders');

  let posts = 0;
  await page.route('**/api/v1/purchase-orders', async (route) => {
    if (route.request().method() === 'POST') {
      posts += 1;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    return route.continue();
  });

  const before = await listNumbers(page, '/procurement/purchase-orders');
  await page.getByLabel('Supplier').selectOption({ label: 'DEMO-SUP' });
  await page.getByLabel('Warehouse').selectOption({ label: 'RAW' });
  await page.getByLabel('Product').selectOption({ label: 'DEMO-BOARD' });
  await page.getByLabel('Quantity').fill('1');
  await page.getByLabel('Unit price').fill('10');
  const responsePromise = page.waitForResponse(
    (response) => response.url().includes('/api/v1/purchase-orders') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create order' }).click();
  await page.getByRole('button', { name: 'Create order' }).click({ force: true });
  await responsePromise;

  const created = await newRowNumbers(page, '/procurement/purchase-orders', before);
  expect(posts).toBe(1);
  expect(created).toHaveLength(1);
});
