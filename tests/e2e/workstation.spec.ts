import { expect, test } from '@playwright/test';

test('DEAD AIR workstation vertical slice', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/');
  await expect(page).toHaveTitle(/DEAD AIR/);
  await expect(page.getByRole('button', { name: /POWER ON/ })).toBeVisible();

  await page.getByRole('button', { name: /POWER ON/ }).click();
  await expect(page.getByText('VESPER RESEARCH STATION', { exact: true })).toBeVisible();
  await expect(page.getByText('FACILITY SCHEMATIC', { exact: true })).toBeVisible();
  await expect(page.getByText(/MOCK ADAPTER — NOT STEP 5/)).toBeVisible();
  await expect(page.getByText(/Control\? This is Mercer/).first()).toBeVisible();

  await page.screenshot({ path: 'test-results/screenshots/workstation-1920x1080.png', fullPage: true });

  const input = page.getByLabel('TEXT FALLBACK');
  await expect(input).toBeEnabled();
  await input.fill('Go to the generator.');
  await page.getByRole('button', { name: 'SEND' }).click();

  await expect(page.getByText(/Copy\. Moving to generator now/).first()).toBeVisible();
  await expect(page.locator('[data-movement="mercer"]')).toBeVisible();
  await expect(page.locator('[data-channel="05"]')).toBeVisible();

  await page.screenshot({ path: 'test-results/screenshots/transmission-1920x1080.png', fullPage: true });

  await expect(input).toBeEnabled();
  await input.fill('What do you remember?');
  await page.getByRole('button', { name: 'SEND' }).click();
  await expect(page.getByText(/generator.*I have not forgotten/i).first()).toBeVisible();

  await page.getByRole('button', { name: 'PERSONNEL ARCHIVE' }).click();
  await expect(page.getByText('VALE, ADRIAN')).toBeVisible();
  await expect(page.getByText(/Date of death: 06 JUL 1998/)).toBeVisible();
  await page.getByRole('button', { name: 'CLOSE' }).click();

  await expect(input).toBeEnabled();
  await input.fill('unsent text before restart');
  await page.getByRole('button', { name: 'RESTART' }).click();
  await expect(page.getByText(/Control\? This is Mercer/).first()).toBeVisible();
  await expect(input).toHaveValue('');
  await expect(page.locator('[data-channel="05"]')).toHaveCount(0);

  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.getByText('FACILITY SCHEMATIC', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/workstation-1366x768.png', fullPage: true });

  expect(consoleErrors).toEqual([]);
});

test('development voice audition reports honest fallback state', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/?audition=1');
  await expect(page.getByRole('heading', { name: 'VOICE AUDITION' })).toBeVisible();
  await expect(page.getByText('PROVIDER DIAGNOSTICS')).toBeVisible();
  await expect(page.getByText(/MOCK AUDIO — NOT STEPAUDIO/)).toBeVisible();
  await expect(page.getByText(/Mock mode is active/)).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/voice-audition.png', fullPage: true });

  expect(consoleErrors).toEqual([]);
});

test('flagged Three.js greybox renders the CRT interface and benchmark', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/?visual=3d&benchmark=1');
  await page.getByRole('button', { name: /POWER ON/ }).click();
  await expect(page.locator('.three-canvas')).toBeVisible();
  await expect(page.getByText('FACILITY SCHEMATIC', { exact: true })).toBeVisible();
  const benchmark = page.locator('[data-benchmark]');
  await expect(benchmark).toBeVisible();
  await expect.poll(async () => Number(await benchmark.getAttribute('data-fps'))).toBeGreaterThan(0);
  const input = page.getByLabel('TEXT FALLBACK');
  await expect(input).toBeEnabled();
  await input.fill('Go to the generator.');
  await page.getByRole('button', { name: 'SEND' }).click();
  await expect(page.getByText(/Copy\. Moving to generator now/).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/threejs-1920x1080.png', fullPage: true });

  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.getByText('FACILITY SCHEMATIC', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/threejs-1366x768.png', fullPage: true });

  expect(consoleErrors).toEqual([]);
});
