import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const registry = JSON.parse(readFileSync(path.join(root, 'ASSET_REGISTRY_V3.json'), 'utf8')) as {
  assetCount: number;
  assets: Array<{ filename: string; triangles: number; provenanceModelId: string | null; namedNodes: Array<{ name: string }> }>;
};

describe('Relay V3 Tripo production assets', () => {
  it('registers both supplied optimized GLBs with provenance and expected geometry', () => {
    expect(registry.assetCount).toBe(34);
    const fixture = registry.assets.find((asset) => asset.filename === 'Relay04-Fixture.glb');
    const internals = registry.assets.find((asset) => asset.filename === 'Relay04-Internals.glb');
    expect(fixture).toMatchObject({ triangles: 10386, provenanceModelId: '01a2d45a-9388-74aa-9327-692896c37ce6' });
    expect(internals).toMatchObject({ triangles: 16500, provenanceModelId: '01a2d45a-d9c0-7540-b9cd-36bf69b4fa81' });
    expect(fixture?.namedNodes.map((node) => node.name)).toEqual(expect.arrayContaining(['housing-top', 'tube-a', 'tube-b', 'diffuser']));
    expect(internals?.namedNodes.map((node) => node.name)).toContain('breaker-internals');
  });

  it('keeps the supplied original sources and job provenance outside the public web root', () => {
    expect(() => readFileSync(path.join(root, 'assets-source/relay-v3/originals/Fixture.raw.glb'))).not.toThrow();
    expect(() => readFileSync(path.join(root, 'assets-source/relay-v3/originals/Internals.raw.glb'))).not.toThrow();
    const jobs = JSON.parse(readFileSync(path.join(root, 'assets-source/relay-v3/originals/jobs.json'), 'utf8')) as Array<{ asset: string; model: string }>;
    expect(jobs.map((job) => job.asset)).toEqual(['Fixture', 'Internals']);
  });
});
