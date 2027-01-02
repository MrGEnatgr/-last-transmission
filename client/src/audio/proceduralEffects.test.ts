import { describe, expect, it } from 'vitest';
import { EFFECT_RECIPES } from './proceduralEffects.js';
import type { ProceduralEffect } from './proceduralEffects.js';
import { AUDIO_BUSES } from './mixer.js';

const M4_EFFECTS: ProceduralEffect[] = [
  'knock',
  'footsteps-behind',
  'metal-contraction',
  'ballast-ignition',
  'radio-open',
  'radio-close',
  'chair',
  'cabinet-open',
  'cabinet-close',
  'flashlight-on',
  'flashlight-off',
  'flashlight-handling',
  'breathing-channel',
  'wind-pressure',
];

describe('procedural effect recipes', () => {
  it('authors every requested M4 effect', () => {
    for (const effect of M4_EFFECTS) {
      expect(EFFECT_RECIPES[effect]).toBeDefined();
    }
  });

  it('routes effects to coherent buses with finite positive durations', () => {
    for (const effect of Object.keys(EFFECT_RECIPES) as ProceduralEffect[]) {
      const recipe = EFFECT_RECIPES[effect];
      expect(AUDIO_BUSES).toContain(recipe.bus);
      expect(recipe.duration).toBeGreaterThan(0);
      expect(Number.isFinite(recipe.duration)).toBe(true);
      expect(recipe.gain).toBeGreaterThan(0);
      expect(Number.isFinite(recipe.gain)).toBe(true);
    }
  });

  it('keeps environmental, interaction, survivor, and horror cues separated', () => {
    expect(EFFECT_RECIPES.knock.bus).toBe('horror');
    expect(EFFECT_RECIPES['metal-contraction'].bus).toBe('environment');
    expect(EFFECT_RECIPES['ballast-ignition'].bus).toBe('electrical');
    expect(EFFECT_RECIPES['footsteps-behind'].bus).toBe('movement');
    expect(EFFECT_RECIPES['cabinet-open'].bus).toBe('interaction');
    expect(EFFECT_RECIPES['breathing-channel'].bus).toBe('survivor');
    expect(EFFECT_RECIPES['wind-pressure'].bus).toBe('weather');
  });
});
