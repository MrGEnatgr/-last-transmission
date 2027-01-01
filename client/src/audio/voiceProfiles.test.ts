import { describe, expect, it } from 'vitest';
import type { SurvivorId } from '@dead-air/shared';
import { getVoiceProfile } from './voiceProfiles.js';

describe('getVoiceProfile', () => {
  it('gives Mercer and Vale distinct radio voice profiles', () => {
    const mercer = getVoiceProfile('mercer');
    const vale = getVoiceProfile('vale');

    expect(mercer.pitch).not.toBe(vale.pitch);
    expect(mercer.rate).toBeGreaterThan(0);
    expect(vale.rate).toBeLessThan(mercer.rate);
  });

  it('provides a safe default for every survivor', () => {
    const ids: SurvivorId[] = ['ward', 'mercer', 'park', 'sokolov', 'vale'];
    for (const id of ids) {
      expect(getVoiceProfile(id).volume).toBeGreaterThan(0);
      expect(getVoiceProfile(id).volume).toBeLessThanOrEqual(1);
    }
  });
});
