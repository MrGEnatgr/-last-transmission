import { expect, test } from '@playwright/test';

test('Relay V3 separation branch supports returning to the chair before reset', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?visual=relay');
  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await page.waitForFunction(() => window.__relay?.getState().started);
  await page.evaluate(() => window.__relay!.sit());
  await page.waitForFunction(() => window.__relay!.getState().playerState === 'SEATED');
  await page.evaluate(() => window.__relay!.advanceEncounter(6.2));
  await page.getByRole('button', { name: 'SAY NOTHING' }).click();
  await page.evaluate(() => window.__relay!.advanceEncounter(4.7));
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-encounter', 'blackout');
  await page.evaluate(() => window.__relay!.stand());
  await page.waitForFunction(() => window.__relay!.getState().playerState === 'STANDING');
  await page.evaluate(() => window.__relay!.setView({ x: 0, z: 4.8, yaw: Math.PI, pitch: 0 }));
  await page.evaluate(() => window.__relay!.advanceEncounter(0.2));
  await expect.poll(async () => page.evaluate(() => window.__relay!.getEncounter().branch)).toBe('undecided');
  expect((await page.evaluate(() => window.__relay!.getEncounter())).phase).toBe('separation');
  await page.evaluate(() => window.__relay!.setView({ x: -0.9, z: 2.3, yaw: 0, pitch: -0.12 }));
  await page.evaluate(() => window.__relay!.advanceEncounter(0.2));
  await expect.poll(async () => page.evaluate(() => window.__relay!.getEncounter().branch)).toBe('returned');
});

test('Relay V3 reports an asset load failure without silently loading the greybox', async ({ page }) => {
  await page.route('**/Relay04-chair.glb', (route) => route.abort());
  await page.goto('/?visual=relay');
  await expect(page.getByRole('button', { name: 'ASSET LOAD FAILED' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('alert')).toContainText('Relay04-chair.glb');
  await expect(page.getByRole('button', { name: 'BEGIN SHIFT' })).toHaveCount(0);
});
