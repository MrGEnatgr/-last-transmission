import { expect, test } from '@playwright/test';

test('Relay V3 accepts real chair, flashlight, pause and restart input', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/?visual=relay&benchmark=1');
  await expect(page.getByRole('heading', { name: 'RELAY 04' })).toBeVisible();
  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await page.waitForFunction(() => window.__relay?.getState().started);

  await page.evaluate(() => window.__relay!.lookAt(-0.9, 0.65, 1.57));
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', 'Sit down');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__relay!.getState().playerState === 'SEATED');
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-workstation', 'true');
  await page.evaluate(() => window.__relay!.resetEncounter());

  await page.keyboard.press('KeyF');
  await expect.poll(async () => page.evaluate(() => window.__relay!.getState().flashlight)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'true');
  await page.getByRole('button', { name: 'RESUME SHIFT' }).click();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__relay!.getState().playerState === 'STANDING');

  const before = await page.evaluate(() => window.__relay!.getState());
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyS');
  const after = await page.evaluate(() => window.__relay!.getState());
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.2);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'RESTART SHIFT' }).click();
  await expect.poll(async () => page.evaluate(() => window.__relay!.getState().flashlight)).toBe(false);
  const restarted = await page.evaluate(() => window.__relay!.getState());
  expect(restarted.x).toBeCloseTo(-0.9, 1);
  expect(restarted.z).toBeCloseTo(2.3, 1);
  expect(restarted.encounter).toBe('contact');
  expect(errors).toEqual([]);
});
