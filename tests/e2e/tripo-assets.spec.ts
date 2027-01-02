import { expect, test } from '@playwright/test';

test('Relay V3 binds the supplied Tripo fixture and breaker insert to gameplay nodes', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?visual=relay');
  await page.getByRole('button', { name: 'BEGIN SHIFT' }).click();
  await page.waitForFunction(() => window.__relay?.getState().started);
  const nodes = await page.evaluate(() => {
    const scene = window.__relay!.scene;
    const fixture = scene.getObjectByName('fluorescent-fixture');
    const cover = scene.getObjectByName('Cover');
    const internals = cover?.getObjectByName('breaker-internals');
    const housing = fixture?.getObjectByName('housing-top') as { material?: { name?: string } } | undefined;
    const insert = internals as { material?: { name?: string } } | undefined;
    return {
      fixture: Boolean(fixture),
      fixtureMaterial: housing?.material?.name === 'Fixture-PBR',
      internalsMaterial: insert?.material?.name === 'Internals-PBR',
      tubeA: Boolean(fixture?.getObjectByName('tube-a')),
      tubeB: Boolean(fixture?.getObjectByName('tube-b')),
      diffuser: Boolean(fixture?.getObjectByName('diffuser')),
      internalsOnCover: Boolean(internals),
      internalsVisible: Boolean(internals?.visible),
      switches: ['MAIN', 'RADIO', 'HEAT', 'LIGHTS'].every((id) => Boolean(scene.getObjectByName(`Switch_${id}`))),
    };
  });
  expect(nodes).toEqual({ fixture: true, fixtureMaterial: true, internalsMaterial: true, tubeA: true, tubeB: true, diffuser: true, internalsOnCover: true, internalsVisible: true, switches: true });
});
