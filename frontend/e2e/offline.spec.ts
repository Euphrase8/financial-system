import { randomUUID } from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const headers = { 'X-Requested-With': 'app' };

/** A new person with one account of 100,000, signed in and past the setup. */
async function start(page: Page) {
  const write = async (method: 'post' | 'patch', path: string, data: object) => {
    const answer = await page.request[method](`/api/v1${path}`, { data, headers });
    expect(answer.ok(), `${path}: ${await answer.text()}`).toBeTruthy();
  };
  await write('post', '/auth/register', { name: 'Offline Test', email: `e2e-${randomUUID()}@example.com`, password: randomUUID() });
  await write('post', '/accounts', { client_id: randomUUID(), name: 'M-Pesa', kind: 'mobile', provider: 'mpesa', opening_balance: 10_000_000 });
  await write('patch', '/me', { setup_completed: true });
  await page.goto('/activity');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByText('Opening balance')).toBeVisible();
}

async function addExpense(page: Page, amount: string) {
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  await page.getByLabel('Amount', { exact: true }).fill(amount);
  await page.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Food' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

const amounts = async (page: Page): Promise<number[]> => {
  const answer = (await (await page.request.get('/api/v1/transactions?type=expense', { headers })).json()) as { data: { amount: number }[] };
  return answer.data.map(({ amount }) => amount).sort((a, b) => a - b);
};
const waiting = (page: Page) => page.getByRole('region', { name: 'Waiting to send' }).getByRole('listitem');
const offline = (context: BrowserContext, value: boolean) => context.setOffline(value);

test('three entries made offline survive closing the app and are sent once each', async ({ page, context }) => {
  await start(page);
  await offline(context, true);
  for (const amount of ['1000', '2000', '3000']) await addExpense(page, amount);
  await expect(waiting(page)).toHaveCount(3);
  await page.close();

  const again = await context.newPage();
  await again.goto('/activity');
  await expect(waiting(again)).toHaveCount(3);
  await expect(again.getByText(/^Balances from/)).toBeVisible();
  await expect(again.getByText('3 entries are not in the balances yet')).toBeVisible();
  await offline(context, false);
  await expect(waiting(again)).toHaveCount(0);
  await again.reload();
  await expect.poll(() => amounts(again)).toEqual([100_000, 200_000, 300_000]);
});

test('an answer that is lost after the server saved leaves one entry', async ({ page, context }) => {
  await start(page);
  let lost = 0;
  await context.route('**/api/v1/transactions', async (route) => {
    if (route.request().method() !== 'POST' || lost > 0) return route.fallback();
    lost++;
    await route.fetch();
    await route.abort('connectionreset');
  });
  await addExpense(page, '4000');
  await expect(waiting(page)).toHaveCount(1);
  expect(await amounts(page)).toEqual([400_000]);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(waiting(page)).toHaveCount(0);
  expect(await amounts(page)).toEqual([400_000]);
});

test('signing out asks about waiting entries and leaves nothing personal behind', async ({ page, context }) => {
  await start(page);
  await context.route('**/api/v1/transactions', (route) => (route.request().method() === 'POST' ? route.abort() : route.fallback()));
  await addExpense(page, '5000');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('1 entry has not been sent yet');
  await question.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/auth\/sign-in/);

  const left = () =>
    page.evaluate(async () => {
      const found: string[] = [];
      for (const { name } of await indexedDB.databases()) {
        const database = await new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(name ?? '');
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        for (const store of database.objectStoreNames) {
          const keys = await new Promise<IDBValidKey[]>((resolve) => {
            const request = database.transaction(store).objectStore(store).getAllKeys();
            request.onsuccess = () => resolve(request.result);
          });
          found.push(...keys.map((key) => `${store}: ${String(key)}`));
        }
        database.close();
      }
      found.push(...Object.keys(localStorage).filter((key) => !['theme', 'hide-amounts', 'sidebar:collapsed'].includes(key)));
      for (const name of await caches.keys()) {
        for (const { url } of await (await caches.open(name)).keys()) if (/\/api\/|shared-text/.test(url)) found.push(url);
      }
      return found;
    });
  await expect.poll(left).toEqual([]);
});

test('a message that another app shares waits in the box, and is not in the address', async ({ page }) => {
  await start(page);
  // The phone sends the same form when a person picks this app under Share.
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.method = 'post';
    form.enctype = 'multipart/form-data';
    form.action = '/capture';
    const field = document.createElement('input');
    field.name = 'text';
    field.value = 'You paid TZS 8,000 to MAMA NEEMA';
    form.append(field);
    document.body.append(form);
    form.submit();
  });
  await expect(page.getByLabel('Messages from your bank or phone')).toHaveValue('You paid TZS 8,000 to MAMA NEEMA');
  expect(new URL(page.url()).search).toBe('');
});
