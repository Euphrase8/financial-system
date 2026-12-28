import { createHmac, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { devices, expect, test, type BrowserContext, type Page } from '@playwright/test';

const headers = { 'X-Requested-With': 'app' };
/** Each system has its own name for it. */
const turnOn = /^Turn on (Windows Hello|fingerprint or face|Touch ID)$/;
const use = /^Use (Windows Hello|fingerprint or face|Touch ID)$/;
const mailFolder = '../backend/tmp/mail';

/** What an authenticator app would show. */
function code(secret: string, periods = 0): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret].map((letter) => letters.indexOf(letter).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + periods));
  const sum = createHmac('sha1', key).update(counter).digest();
  const at = (sum.at(-1) ?? 0) & 15;
  return String((sum.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The newest link to this address. The API of the tests writes messages as files. */
async function linkFor(email: string, page: string): Promise<string> {
  let link: string | undefined;
  await expect(() => {
    const letters = readdirSync(mailFolder).map((name) => readFileSync(`${mailFolder}/${name}`, 'utf8'));
    link = letters.filter((text) => text.startsWith(`To: ${email}\n`)).map((text) => new RegExp(`https?://\\S+/auth/${page}#token=\\S+`).exec(text)?.[0]).findLast(Boolean);
    expect(link).toBeTruthy();
  }).toPass({ timeout: 5000 });
  return link ?? '';
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/** Edge plays the fingerprint reader of the device. */
async function withReader(context: BrowserContext, page: Page) {
  const device = await context.newCDPSession(page);
  await device.send('WebAuthn.enable');
  const { authenticatorId } = await device.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return { device, authenticatorId };
}

/** The first sign-in on a phone sets a PIN and a fingerprint. From then on they open the app. */
async function usePhone(context: BrowserContext, email: string, password: string) {
  const page = await context.newPage();
  await withReader(context, page);
  const press = async (pin: string) => {
    for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click();
  };
  const greeting = page.getByRole('heading', { name: 'Enter your PIN' });
  const home = page.getByRole('heading', { name: 'Home' });
  await page.goto('/auth/sign-in');
  await page.getByRole('button', { name: 'Use the browser this time' }).click();
  await expect(page.getByRole('button', { name: use })).toHaveCount(0);
  await signIn(page, email, password);
  await expect(page.getByRole('heading', { name: 'Create a PIN' })).toBeVisible();
  await press('4826');
  await expect(page.getByRole('heading', { name: 'Repeat your PIN' })).toBeVisible();
  await press('4826');
  await page.getByRole('button', { name: turnOn }).click();
  await expect(home).toBeVisible();

  // Opening the app again asks for the PIN, also without a connection.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(greeting).toBeVisible();
  await expect(page.getByText('Welcome back, Security')).toBeVisible();
  await press('9999');
  await expect(page.getByRole('alert')).toContainText('4 tries left');
  await press('4826');
  await expect(home).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(greeting).toBeVisible();
  await press('9999');
  await expect(page.getByRole('alert')).toContainText('Wrong PIN');
  await press('4826');
  await expect(home).toBeVisible();
  await context.setOffline(false);

  // Signed out, the same screen signs in: with the PIN, then with the fingerprint.
  const signOut = async () => {
    const answer = await page.request.post('/api/v1/auth/sign-out', { headers });
    expect(answer.ok()).toBeTruthy();
    await page.goto('/');
    await expect(page).toHaveURL(/auth\/sign-in/);
    await expect(greeting).toBeVisible();
  };
  await signOut();
  await press('4826');
  await expect(home).toBeVisible();
  await signOut();
  await page.getByRole('button', { name: use }).click();
  await expect(home).toBeVisible();

  // Five wrong PINs end the PIN. "Not you" ends the greeting.
  await signOut();
  for (let wrong = 0; wrong < 5; wrong++) {
    await press('9999');
    await expect(page.getByRole('status').filter({ hasText: '0 of 4 digits' }).or(page.getByLabel('Email'))).toBeAttached();
  }
  await expect(page.getByLabel('Email')).toBeVisible();
  await page.goto('/auth/sign-in');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByRole('button', { name: 'Not Security?' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Email')).toBeVisible();
}

test('a PIN, a passkey, two-step sign-in and the links in emails open the account', async ({ page, context, browser, baseURL }) => {
  test.setTimeout(120_000);
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const made = await page.request.post('/api/v1/auth/register', { data: { name: 'Security Test', email, password }, headers });
  expect(made.ok()).toBeTruthy();
  await page.request.patch('/api/v1/me', { data: { setup_completed: true }, headers });

  const phone = await browser.newContext({ ...devices['Pixel 7'], baseURL });
  await usePhone(phone, email, password);
  await phone.close();
  // The fingerprint of that phone goes, so that only this computer is left.
  const { data: old } = (await (await page.request.get('/api/v1/me/passkeys', { headers })).json()) as { data: { id: string }[] };
  for (const { id } of old) await page.request.delete(`/api/v1/me/passkeys/${id}`, { headers });

  const { device, authenticatorId } = await withReader(context, page);

  // After a password, the device offers its fingerprint or face. It opens the account from then on.
  await context.clearCookies();
  await page.goto('/auth/sign-in');
  await signIn(page, email, password);
  await page.getByRole('button', { name: turnOn }).click();
  await expect(page).toHaveURL('/');
  await context.clearCookies();
  await page.goto('/auth/sign-in');
  await page.getByRole('button', { name: use }).click();
  await expect(page).toHaveURL('/');

  // The link in the first email.
  await page.goto('/settings');
  await expect(page.getByText('Not confirmed')).toBeVisible();
  await page.goto(await linkFor(email, 'verify-email'));
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Email confirmed')).toBeVisible();

  // Removed and turned on again in Settings, then the lock that uses it.
  await page.goto('/settings');
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Remove / }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: turnOn }).click();
  await page.getByLabel('Your password').fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Turned on for this device')).toBeVisible();
  await page.getByRole('switch', { name: 'Lock on this device' }).check();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  await device.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
  await page.getByRole('button', { name: use }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await device.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });
  await page.getByRole('button', { name: use }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

  // Without a connection the device checks by itself.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: use }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await context.setOffline(false);

  // Two-step sign-in.
  await page.reload();
  await page.getByRole('button', { name: use }).click();
  await page.getByRole('switch', { name: 'Lock on this device' }).uncheck();
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByLabel('Your password').fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('Type the key by hand').click();
  const secret = ((await page.locator('details p').textContent()) ?? '').replaceAll(' ', '');
  await page.getByLabel('Verification code').fill(code(secret));
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(10);
  const recovery = (await page.getByRole('dialog').getByRole('listitem').first().textContent()) ?? '';
  await page.getByRole('button', { name: 'I have kept them' }).click();
  await expect(page.getByRole('button', { name: 'Turn off' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: 'Use password' }).click();
  await signIn(page, email, password);
  await page.getByLabel('Verification code').fill(code(secret, 1));
  await expect(page).toHaveURL('/');

  // Out again, then in with the passkey alone.
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: use }).click();
  await expect(page).toHaveURL('/');

  // A forgotten password. The recovery code stands in for the phone.
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('button', { name: 'Use password' }).click();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send link' }).click();
  await expect(page.getByText('Check your email')).toBeVisible();
  await page.goto(await linkFor(email, 'reset-password'));
  const next = randomUUID();
  await page.getByLabel('New password').fill(next);
  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByRole('button', { name: 'Use password' }).click();
  await signIn(page, email, next);
  await page.getByRole('button', { name: 'Use a recovery code' }).click();
  await page.getByLabel('Recovery code').fill(recovery);
  await page.getByRole('button', { name: 'Continue' }).click();
  // The reset removed the passkey, so the device is offered again.
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page).toHaveURL('/');
});
