import { devices, expect, test } from '@playwright/test';

test.use({ ...devices['Pixel 7'], channel: process.env.E2E_BROWSER ?? 'msedge' });

test('a phone in a browser is asked to install, and can go on without', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Use the browser this time' }).click();
  await expect(page).toHaveURL(/auth\/sign-in/);
  await expect(page.getByLabel('Email')).toBeVisible();
});
