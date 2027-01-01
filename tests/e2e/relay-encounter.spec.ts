import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

interface RelayState {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  workstation: boolean;
  encounter: string;
  power: string;
}

for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
  test(`Relay 04 first encounter completes through real input at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize(viewport);
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));

    const state = () => page.evaluate(() => window.__relay!.getState()) as Promise<RelayState>;
    const encounter = () => page.evaluate(() => window.__relay!.getEncounter());
    const screenshot = (name: string) => page.screenshot({ path: `test-results/screenshots/relay-${name}-${viewport.width}x${viewport.height}.png` });

    const holdUntil = async (key: string, predicate: (value: RelayState) => boolean, timeout = 30_000) => {
      const startedAt = Date.now();
      await page.keyboard.down(key);
      try {
        while (Date.now() - startedAt < timeout) {
          const current = await state();
          if (predicate(current)) return;
          await page.waitForTimeout(100);
        }
        throw new Error(`Movement timed out holding ${key}: ${JSON.stringify(await state())}`);
      } finally {
        await page.keyboard.up(key);
      }
    };

    const turnTo = async (target: number) => {
      const center = page.viewportSize()!;
      const centerX = center.width / 2;
      const centerY = center.height / 2;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        await page.mouse.move(centerX, centerY);
        await page.waitForTimeout(200);
        const current = await state();
        let delta = target - current.yaw;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        if (Math.abs(delta) < 0.12) return { x: centerX, y: centerY };
        const movementX = -delta / 0.0022;
        await page.mouse.move(centerX + movementX, centerY, { steps: 8 });
        await page.waitForTimeout(350);
        const next = await state();
        let remaining = target - next.yaw;
        while (remaining > Math.PI) remaining -= Math.PI * 2;
        while (remaining < -Math.PI) remaining += Math.PI * 2;
        if (Math.abs(remaining) < 0.12) return { x: centerX + movementX, y: centerY };
      }
      throw new Error(`Turn timed out toward ${target}: ${JSON.stringify(await state())}`);
    };

    const keyToward = (axis: 'x' | 'z', delta: number, yaw: number) => {
      const candidates = [
        { key: 'KeyW', x: -Math.sin(yaw), z: -Math.cos(yaw) },
        { key: 'KeyS', x: Math.sin(yaw), z: Math.cos(yaw) },
        { key: 'KeyD', x: Math.cos(yaw), z: -Math.sin(yaw) },
        { key: 'KeyA', x: -Math.cos(yaw), z: Math.sin(yaw) },
      ];
      return candidates.reduce((best, candidate) => (
        candidate[axis] * Math.sign(delta) > best[axis] * Math.sign(delta) ? candidate : best
      )).key;
    };

    const centerZ = async (target: number) => {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const current = await state();
        const delta = target - current.z;
        if (Math.abs(delta) < 0.08) return;
        const key = keyToward('z', delta, current.yaw);
        await page.keyboard.down(key);
        await page.waitForFunction(
          ({ targetZ, increasing }) => {
            const value = window.__relay!.getState();
            return increasing ? value.z >= targetZ - 0.05 : value.z <= targetZ + 0.05;
          },
          { targetZ: target, increasing: delta > 0 },
          { timeout: 6_000 },
        );
        await page.keyboard.up(key);
        await page.waitForFunction(() => window.__relay!.getState().speed < 0.05, null, { timeout: 6_000 });
        await page.waitForTimeout(150);
      }
    };

    const centerX = async (target: number, tolerance = 0.08) => {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const current = await state();
        const delta = target - current.x;
        if (Math.abs(delta) <= tolerance) return;
        const key = keyToward('x', delta, current.yaw);
        await page.keyboard.down(key);
        await page.waitForFunction(
          ({ targetX, increasing, tolerance }) => {
            const value = window.__relay!.getState();
            return increasing ? value.x >= targetX - tolerance : value.x <= targetX + tolerance;
          },
          { targetX: target, increasing: delta > 0, tolerance },
          { timeout: 6_000 },
        );
        await page.keyboard.up(key);
        await page.waitForFunction(() => window.__relay!.getState().speed < 0.05, null, { timeout: 6_000 });
        await page.waitForTimeout(150);
      }
      const final = await state();
      if (Math.abs(final.x - target) > tolerance) {
        throw new Error(`X alignment timed out toward ${target}: ${JSON.stringify(final)}`);
      }
    };

    const moveXInto = async (minX: number, maxX: number) => {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const current = await state();
        if (current.x >= minX && current.x <= maxX) return;
        const target = current.x < minX ? minX : maxX;
        const key = keyToward('x', target - current.x, current.yaw);
        await page.keyboard.down(key);
        await page.waitForFunction(
          ({ minX, maxX }) => {
            const x = window.__relay!.getState().x;
            return x >= minX && x <= maxX;
          },
          { minX, maxX },
          { timeout: 6_000 },
        );
        await page.keyboard.up(key);
        await page.waitForFunction(() => window.__relay!.getState().speed < 0.05, null, { timeout: 6_000 });
        await page.waitForTimeout(150);
      }
      throw new Error(`X alignment timed out within ${minX}..${maxX}: ${JSON.stringify(await state())}`);
    };

    await page.goto('/?visual=relay&benchmark=1');
    await expect(page.getByRole('heading', { name: 'RELAY 04' })).toBeVisible();
    await screenshot('initial');
    await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
    await page.waitForFunction(() => window.__relay?.getState().started);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(700);
    await screenshot('workstation');
    await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'promise', null, { timeout: 20_000 });
    const promiseButton = page.getByRole('button', { name: 'I WILL STAY ON THE RADIO' });
    await expect(promiseButton).toBeEnabled({ timeout: 15_000 });
    await promiseButton.click();
    await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'blackout', null, { timeout: 20_000 });
    await screenshot('blackout');

    await page.keyboard.press('KeyE');
    await page.waitForTimeout(700);
    await page.keyboard.press('KeyQ');
    await holdUntil('KeyW', (current) => current.z > 4.6);
    await holdUntil('KeyA', (current) => current.x > 4.75);
    await centerX(5.15, 0.6);
    await centerZ(4.9);
    await page.waitForFunction(() => window.__relay?.getEncounter().power === 'emergency', null, { timeout: 10_000 });
    await screenshot('corridor-emergency');
    await holdUntil('KeyW', (current) => current.z > 7.25);
    await centerZ(7.4);
    await holdUntil('KeyA', (current) => current.x > 9.7);
    await centerX(10.3, 0.4);
    await centerZ(7.55);
    const breakerAimState = await state();
    const breakerYaw = Math.atan2(-(11.38 - breakerAimState.x), -(7.55 - breakerAimState.z));
    const breakerDistance = Math.hypot(11.38 - breakerAimState.x, 7.55 - breakerAimState.z);
    const breakerPitch = Math.atan2(1.05 - 1.62, breakerDistance);
    const breakerMouse = await turnTo(breakerYaw);
    const pitchDelta = breakerPitch - (await state()).pitch;
    await page.mouse.move(breakerMouse.x, breakerMouse.y - pitchDelta / 0.0022, { steps: 6 });
    await page.waitForTimeout(350);
    await expect(page.getByTestId('relay-shell')).toHaveAttribute('data-focus', 'Reset relay breaker');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'restored', null, { timeout: 10_000 });
    await expect.poll(async () => (await encounter()).shutterOpen).toBe(true);
    await page.waitForTimeout(2500);
    await screenshot('restored');

    await turnTo(Math.PI / 2);
    await centerZ(7.55);
    await holdUntil('KeyW', (current) => current.x < 5.25);
    await centerX(5.15, 0.5);
    await turnTo(0);
    await holdUntil('KeyW', (current) => current.z < 4.75);
    await turnTo(Math.PI / 2);
    await moveXInto(2.7, 3.3);
    await turnTo(0);
    await holdUntil('KeyW', (current) => current.z < 2.25);
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'complete', null, { timeout: 10_000 });

    await expect(page.getByRole('button', { name: 'Select channel 05' })).toBeEnabled();
    await screenshot('channel05');
    expect(consoleErrors).toEqual([]);
  });
}

test('Relay 04 separation branch accepts returning to the radio through real input', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const state = () => page.evaluate(() => window.__relay!.getState()) as Promise<RelayState>;
  const holdUntil = async (key: string, predicate: (value: RelayState) => boolean) => {
    const startedAt = Date.now();
    await page.keyboard.down(key);
    try {
      while (Date.now() - startedAt < 30_000) {
        const current = await state();
        if (predicate(current)) return;
        await page.waitForTimeout(100);
      }
      throw new Error(`Movement timed out holding ${key}: ${JSON.stringify(await state())}`);
    } finally {
      await page.keyboard.up(key);
    }
  };

  await page.goto('/?visual=relay&benchmark=1');
  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await page.waitForFunction(() => window.__relay?.getState().started);
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'promise', null, { timeout: 20_000 });
  const declineButton = page.getByRole('button', { name: 'SAY NOTHING' });
  await expect(declineButton).toBeEnabled({ timeout: 15_000 });
  await declineButton.click();
  await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'blackout', null, { timeout: 20_000 });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(700);
  await page.keyboard.press('KeyQ');
  await holdUntil('KeyW', (current) => current.z > 4.6);
  await page.waitForFunction(() => window.__relay?.getEncounter().phase === 'separation', null, { timeout: 10_000 });
  await page.keyboard.press('KeyQ');
  await holdUntil('KeyW', (current) => current.z < 2.3);
  await expect.poll(async () => page.evaluate(() => window.__relay!.getEncounter().branch)).toBe('returned');
});
