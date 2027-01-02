import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const url = option('--url', 'http://localhost:5173/?visual=relay&benchmark=1');
const output = resolve(option('--out', 'test-results/relay-benchmark.json'));
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await page.waitForFunction(() => window.__relay?.getState().started === true);

  const views = [
    { name: 'starting-view', setup: () => page.evaluate(() => window.__relay.setView({ x: -0.9, z: 2.3, yaw: 0, pitch: -0.12 })) },
    { name: 'workstation', setup: () => page.evaluate(() => { window.__relay.sit(); window.__relay.lookAt(0.62, 1.2, 0.57); }) },
    { name: 'window', setup: () => page.evaluate(() => { window.__relay.stand(); window.__relay.setView({ x: 0, z: 2.2, yaw: 0, pitch: 0 }); window.__relay.lookAt(0, 2.03, 0); }) },
    { name: 'breaker', setup: () => page.evaluate(() => { window.__relay.setView({ x: 2.3, z: 3.7, yaw: 0, pitch: 0 }); window.__relay.lookAt(2.98, 1.45, 3.7); }) },
    { name: 'flashlight', setup: () => page.evaluate(() => { window.__relay.setView({ x: -0.9, z: 2.3, yaw: 0, pitch: -0.12 }); window.__relay.setFlashlight(true); }) },
    { name: 'blackout', setup: () => page.evaluate(() => { window.__relay.resetEncounter(); window.__relay.setFlashlight(false); window.__relay.advanceEncounter(56); }) },
    { name: 'major-encounter', setup: () => page.evaluate(() => { window.__relay.setView({ x: 0, z: 5.15, yaw: 0, pitch: 0 }); window.__relay.advanceEncounter(0.2); }) },
  ];

  const results = [];
  for (const view of views) {
    await view.setup();
    await page.evaluate(() => window.__relay.startBenchmark());
    await page.waitForTimeout(3500);
    const report = JSON.parse(await page.evaluate(() => window.__relay.exportBenchmark()));
    results.push({ ...report, view: view.name });
  }

  const payload = {
    capturedAt: new Date().toISOString(),
    userAgent: await page.evaluate(() => navigator.userAgent),
    viewport: page.viewportSize(),
    errors,
    results,
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`Wrote ${results.length} Relay benchmarks to ${output}`);
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
