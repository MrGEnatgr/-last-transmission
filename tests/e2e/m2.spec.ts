import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { getAdjacentRooms } from '@dead-air/shared';
import type { PublicGameState, RoomId, SurvivorId } from '@dead-air/shared';

const api = 'http://localhost:5173/api';
const survivorIds: SurvivorId[] = ['ward', 'mercer', 'park', 'sokolov'];

async function getState(page: Page, sessionId: string): Promise<PublicGameState> {
  const response = await page.request.get(`${api}/session/${sessionId}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()).state;
}

async function transmit(
  page: Page,
  sessionId: string,
  channelId: string,
  transcript: string,
): Promise<PublicGameState> {
  const response = await page.request.post(`${api}/session/${sessionId}/transmit`, {
    data: { channelId, transcript },
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).state;
}

async function waitForSurvivor(
  page: Page,
  sessionId: string,
  survivorId: SurvivorId,
  predicate: (survivor: PublicGameState['survivors'][SurvivorId]) => boolean,
  timeout = 15_000,
) {
  await expect.poll(async () => {
    const state = await getState(page, sessionId);
    return predicate(state.survivors[survivorId]);
  }, { timeout }).toBe(true);
}

function nextRoomToward(state: PublicGameState, survivorId: SurvivorId, target: RoomId): RoomId | null {
  const survivor = state.survivors[survivorId];
  if (!survivor.location) return null;
  const queue: RoomId[] = [survivor.location];
  const previous = new Map<RoomId, RoomId | null>([[survivor.location, null]]);
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    if (current === target) break;
    for (const adjacent of getAdjacentRooms(current)) {
      if (previous.has(adjacent)) continue;
      if (adjacent === 'lab-b' && state.doors['lab-b-seal'].locked) continue;
      previous.set(adjacent, current);
      queue.push(adjacent);
    }
  }
  if (!previous.has(target)) return null;
  let step = target;
  while (previous.get(step) && previous.get(step) !== survivor.location) {
    step = previous.get(step)!;
  }
  return step;
}

async function routeToShelter(page: Page, sessionId: string, survivorId: SurvivorId) {
  for (let step = 0; step < 20; step += 1) {
    let state = await getState(page, sessionId);
    let survivor = state.survivors[survivorId];
    if (survivor.location === 'emergency-shelter' && !survivor.movement) return;
    if (survivor.movement) {
      await waitForSurvivor(page, sessionId, survivorId, (candidate) => !candidate.movement);
      continue;
    }
    const next = nextRoomToward(state, survivorId, 'emergency-shelter');
    if (!next) throw new Error(`No shelter route for ${survivorId}.`);
    state = await transmit(page, sessionId, survivor.channelId, `Go to ${next}.`);
    survivor = state.survivors[survivorId];
    if (survivor.movement) {
      await waitForSurvivor(page, sessionId, survivorId, (candidate) => !candidate.movement);
    }
  }
  throw new Error(`Shelter route did not converge for ${survivorId}.`);
}

test('M2 demo captures channels, movement, encounter, power, refusal, and successful evacuation', async ({ page }) => {
  test.setTimeout(150_000);
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/?demo=1&speed=6&rescue=600');
  const sessionResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/session') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: /POWER ON/ }).click();
  const { state: initial } = await (await sessionResponse).json();
  const sessionId = initial.sessionId as string;

  await expect.poll(async () => {
    const state = await getState(page, sessionId);
    return survivorIds.every((id) => state.survivors[id].radioConnected);
  }, { timeout: 25_000 }).toBe(true);

  for (const channelId of ['01', '02', '03', '04']) {
    await page.locator(`[data-channel="${channelId}"]`).click();
    await expect(page.locator(`[data-channel="${channelId}"]`)).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: `test-results/screenshots/m2-channel-${channelId}.png`, fullPage: true });
  }

  await transmit(page, sessionId, '02', 'Go to medical.');
  await expect(page.getByText(/I cannot reach medical/).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/m2-refusal.png', fullPage: true });

  await Promise.all([
    transmit(page, sessionId, '01', 'Go to security.'),
    transmit(page, sessionId, '03', 'Go to central-corridor.'),
  ]);
  await expect(page.locator('[data-movement="ward"]')).toBeVisible();
  await expect(page.locator('[data-movement="park"]')).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/m2-multiple-moving.png', fullPage: true });

  await expect.poll(async () => {
    const state = await getState(page, sessionId);
    return state.events.some((event) => event.type === 'encounter' && event.text.includes('crossed paths'));
  }, { timeout: 20_000 }).toBe(true);
  await expect(page.getByText(/crossed paths/).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/m2-encounter.png', fullPage: true });

  await transmit(page, sessionId, '02', 'Go to generator.');
  await waitForSurvivor(page, sessionId, 'mercer', (survivor) => survivor.location === 'generator' && !survivor.movement);
  await transmit(page, sessionId, '02', 'Restore power.');
  await expect.poll(async () => (await getState(page, sessionId)).generatorOnline).toBe(true);
  await transmit(page, sessionId, '02', 'Upgrade generator.');
  await expect.poll(async () => (await getState(page, sessionId)).generatorCapacity).toBe(3);
  await transmit(page, sessionId, '02', 'Route power to medical.');
  await expect.poll(async () => (await getState(page, sessionId)).powerAllocation.medical).toBe(true);
  await expect(page.locator('.power-row.online').filter({ hasText: 'MEDICAL' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/m2-power-allocation.png', fullPage: true });

  await expect.poll(async () => (await getState(page, sessionId)).stationTemperature).toBeLessThan(-25);
  await page.screenshot({ path: 'test-results/screenshots/m2-deterioration.png', fullPage: true });

  await expect.poll(async () => (await getState(page, sessionId)).extractionOpen, { timeout: 60_000 }).toBe(true);
  for (const survivorId of survivorIds) await routeToShelter(page, sessionId, survivorId);
  for (const survivorId of survivorIds) {
    const state = await getState(page, sessionId);
    await transmit(page, sessionId, state.survivors[survivorId].channelId, 'Evacuate.');
  }

  await expect(page.getByRole('dialog', { name: 'Incident report' })).toBeVisible();
  await expect(page.getByText('SUCCESSFUL', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/m2-successful-evacuation.png', fullPage: true });
  expect(consoleErrors).toEqual([]);
});

test('M2 demo captures a failed evacuation and dead-air report', async ({ page }) => {
  test.setTimeout(30_000);
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));

  await page.goto('/?demo=1&speed=20&rescue=30');
  await page.getByRole('button', { name: /POWER ON/ }).click();
  await expect(page.getByRole('dialog', { name: 'Incident report' })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('dialog', { name: 'Incident report' }).getByText('DEAD AIR', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/m2-failed-evacuation.png', fullPage: true });
  expect(consoleErrors).toEqual([]);
});
