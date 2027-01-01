import { describe, expect, it } from 'vitest';
import type { SurvivorId } from '@dead-air/shared';
import { getRadioProfile } from './radioProfiles.js';

describe('getRadioProfile', () => {
  it('gives every channel a distinct intelligible radio profile', () => {
    const ids: SurvivorId[] = ['ward', 'mercer', 'park', 'sokolov', 'vale'];
    const profiles = ids.map(getRadioProfile);

    expect(new Set(profiles.map((profile) => profile.highpass)).size).toBe(ids.length);
    for (const profile of profiles) {
      expect(profile.highpass).toBeLessThan(profile.lowpass);
      expect(profile.saturation).toBeGreaterThan(0);
      expect(profile.staticLevel).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps Adrian Vale subtly processed rather than theatrical', () => {
    const vale = getRadioProfile('vale');
    const mercer = getRadioProfile('mercer');

    expect(vale.saturation).toBeLessThan(mercer.saturation);
    expect(vale.staticLevel).toBeLessThan(mercer.staticLevel);
  });
});
