import { expect, test } from '@playwright/test';

test('Relay 04 first-person blockout accepts real input and recovers from pause', async ({ page }) => {
  test.setTimeout(60_000);
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/?visual=relay&benchmark=1');
  await expect(page.getByRole('heading', { name: 'RELAY 04' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/relay-initial.png', fullPage: true });

  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-started', 'true');
  await expect.poll(async () => page.evaluate(() => Boolean(window.__relay))).toBe(true);

  await page.keyboard.press('Tab');
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-workstation', 'true');
  await expect(page.getByText('RX AUDIO', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'true');
  await page.getByRole('button', { name: 'RESUME SHIFT' }).click();
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'false');
  await expect(page.getByLabel('TEXT FALLBACK')).toBeEnabled();
  await page.keyboard.press('KeyE');

  const before = await page.evaluate(() => window.__relay!.getState());
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyW');
  const after = await page.evaluate(() => window.__relay!.getState());
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.25);

  await page.keyboard.press('KeyF');
  await expect.poll(async () => page.evaluate(() => window.__relay!.getState().flashlight)).toBe(true);
  const yaw = await page.evaluate(() => window.__relay!.getState().yaw);
  await page.keyboard.press('KeyQ');
  const turned = await page.evaluate(() => window.__relay!.getState().yaw);
  expect(Math.abs(turned - yaw)).toBeGreaterThan(3);

  await page.screenshot({ path: 'test-results/screenshots/relay-active.png', fullPage: true });

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'true');
  await page.getByRole('button', { name: 'RESUME SHIFT' }).click();
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'false');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'RESTART SHIFT' }).click();
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'false');
  await expect.poll(async () => page.evaluate(() => window.__relay!.getState().flashlight)).toBe(false);
  const restarted = await page.evaluate(() => window.__relay!.getState());
  expect(restarted.x).toBeCloseTo(3, 1);
  expect(restarted.z).toBeCloseTo(2, 1);
  expect(restarted.encounter).toBe('contact');
  expect(consoleErrors).toEqual([]);
});
