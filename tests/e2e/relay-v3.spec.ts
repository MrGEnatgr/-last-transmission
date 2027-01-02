import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

interface RelayState {
  x: number; z: number; yaw: number; pitch: number; flashlight: boolean;
  workstation: boolean; playerState: string; breakerOpen: boolean; airlockOpen: boolean; encounter: string; power: string;
}

const state = (page: Page) => page.evaluate(() => window.__relay!.getState()) as Promise<RelayState>;
const encounter = (page: Page) => page.evaluate(() => window.__relay!.getEncounter());

async function aim(page: Page, x: number, y: number, z: number) {
  await page.evaluate(({ x, y, z }) => window.__relay!.lookAt(x, y, z), { x, y, z });
  await page.waitForTimeout(450);
}

async function view(page: Page, x: number, z: number, yaw: number, pitch: number) {
  await page.evaluate(({ x, z, yaw, pitch }) => window.__relay!.setView({ x, z, yaw, pitch }), { x, z, yaw, pitch });
  await page.waitForTimeout(450);
}

async function sit(page: Page) {
  await aim(page, -0.9, 0.65, 1.57);
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', 'Sit down');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__relay!.getState().playerState === 'SEATED');
}

async function stand(page: Page) {
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => window.__relay!.getState().playerState === 'STANDING');
}

async function restoreCircuits(page: Page) {
  await view(page, 2.3, 3.7, Math.PI / 2, 0);
  await aim(page, 2.73, 1.45, 3.7);
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', 'Open breaker cabinet');
  await page.keyboard.press('KeyE');
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-breaker-open', 'true');
  for (const [id, y] of [['MAIN', 1.657], ['RADIO', 1.381], ['HEAT', 1.243], ['LIGHTS', 1.519]] as const) {
    await aim(page, 2.825, y, 3.721);
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', `${id} circuit switch`);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(250);
  }
  await page.waitForFunction(() => window.__relay!.getEncounter().phase === 'restored');
}

for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
  test(`Relay V3 complete seated horror loop ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(360_000);
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    const shot = (name: string) => page.screenshot({ path: `docs/screenshots/v3/${name}-${viewport.width}x${viewport.height}.png` });

    await page.goto('/?visual=relay');
    await expect(page.getByRole('button', { name: 'BEGIN SHIFT' })).toBeEnabled({ timeout: 60_000 });
    await shot('01-starting-position');
    await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
    await page.waitForFunction(() => window.__relay?.getState().started);
    await aim(page, 0, 1.05, 0.75);
    await shot('02-full-workstation');

    await sit(page);
    await aim(page, 0, 1.1, 0.8);
    await shot('03-seated-workstation');
    await aim(page, 0, 1.25, 6.5);
    await shot('04-looking-behind-seated');
    await aim(page, 0, 2.88, 3);
    await shot('05-overhead-fixture');

    await page.evaluate(() => window.__relay!.resetEncounter());
    await page.evaluate(() => window.__relay!.advanceEncounter(6.2));
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-encounter', 'promise');
    await page.getByRole('button', { name: 'I WILL STAY ON THE RADIO' }).click();
    await page.evaluate(() => window.__relay!.advanceEncounter(4.7));
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-encounter', 'blackout');
    await stand(page);
    await page.keyboard.press('KeyF');
    await expect.poll(async () => (await state(page)).flashlight).toBe(true);
    await view(page, 0, 3.4, Math.PI, 0);
    await aim(page, 0, 1.1, 0.7);
    await shot('08-flashlight-blackout');
    await page.evaluate(() => window.__relay!.advanceEncounter(2.3));
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-power', 'emergency');
    await shot('11-emergency-lighting');

    await view(page, 2.3, 3.7, Math.PI / 2, 0);
    await aim(page, 2.73, 1.45, 3.7);
    await shot('06-closed-breaker');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-breaker-open', 'true');
    await page.waitForTimeout(600);
    await shot('07-open-breaker');
    for (const [id, y] of [['MAIN', 1.657], ['RADIO', 1.381], ['HEAT', 1.243], ['LIGHTS', 1.519]] as const) {
      await aim(page, 2.825, y, 3.721);
      await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', `${id} circuit switch`);
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(250);
    }
    await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'restored');
    await view(page, 0, 4.6, Math.PI, 0.08);
    await aim(page, 0, 1.15, 0.75);
    await shot('12-restored-power');

    await view(page, 0, 2.7, 0, 0.08);
    await aim(page, 0, 2.03, 0);
    await shot('09-exterior-window');
    await view(page, -0.25, 4.5, Math.PI, 0.04);
    await aim(page, -0.15, 1.5, 5.94);
    await shot('10-airlock');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).airlockOpen).toBe(true);

    await view(page, -0.9, 2.3, 0, -0.12);
    await sit(page);
    await page.evaluate(() => window.__relay!.advanceEncounter(0.2));
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-encounter', 'complete');
    await expect.poll(async () => page.evaluate(() => document.pointerLockElement === null)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'true');
    await page.getByRole('button', { name: 'RESUME SHIFT' }).click();
    await expect.poll(async () => page.evaluate(() => document.pointerLockElement === null)).toBe(true);
    await aim(page, 0, 1.1, 0.8);
    await shot('13-final-encounter');
    await aim(page, -0.32, 0.93, 0.973);
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', 'Read operator log');
    await page.keyboard.press('KeyE');
    await expect(page.getByRole('dialog', { name: 'Operator log' })).toBeVisible();
    expect((await encounter(page)).operatorLogInspected).toBe(true);
    await page.getByRole('button', { name: 'CLOSE LOG' }).click();
    await page.getByRole('button', { name: 'ANSWER THE VOICE' }).click();
    await expect(page.getByRole('dialog', { name: 'Ending' })).toContainText('THE STATION KEEPS LISTENING');
    expect((await encounter(page)).finalDecision).toBe('answer-vale');

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'true');
    await page.getByRole('button', { name: 'RESTART SHIFT' }).click();
    await expect.poll(async () => (await state(page)).flashlight).toBe(false);
    expect((await state(page)).x).toBeCloseTo(-0.9, 1);
    expect((await state(page)).z).toBeCloseTo(2.3, 1);
    expect(errors).toEqual([]);
  });
}

test('Relay V3 supports seated 360 look, repeated seating, pause and graphics settings', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?visual=relay');
  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await page.waitForFunction(() => window.__relay?.getState().started);
  await sit(page);
  const yaw = (await state(page)).yaw;
  await aim(page, 0, 1.2, 6.5);
  expect(Math.abs((await state(page)).yaw - yaw)).toBeGreaterThan(2.9);
  await page.evaluate(() => window.__relay!.resetEncounter());
  await stand(page);
  await sit(page);
  await stand(page);
  await sit(page);
  await page.evaluate(() => { window.__relay!.resetEncounter(); window.__relay!.advanceEncounter(6.2); });
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-encounter', 'promise');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'RESUME SHIFT' }).click();
  await expect.poll(async () => page.evaluate(() => document.pointerLockElement === null)).toBe(true);
  await page.getByRole('button', { name: 'SAY NOTHING' }).click();
  await page.keyboard.press('Escape');
  await page.getByLabel('GRAPHICS').selectOption('high');
  await page.getByLabel('REDUCED MOTION').check();
  await page.getByRole('button', { name: 'RESUME SHIFT' }).click();
  await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-paused', 'false');
});
