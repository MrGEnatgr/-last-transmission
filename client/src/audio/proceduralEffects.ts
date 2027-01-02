import type { AudioBus } from './mixer.js';

export type ProceduralEffect =
  | 'relay-click'
  | 'radio-static'
  | 'footstep-floor'
  | 'footstep-metal'
  | 'breaker'
  | 'phone'
  | 'lamp'
  | 'cassette'
  | 'chair'
  | 'electrical'
  | 'horror-pulse'
  | 'breath'
  | 'knock'
  | 'footsteps-behind'
  | 'metal-contraction'
  | 'ballast-ignition'
  | 'radio-open'
  | 'radio-close'
  | 'cabinet-open'
  | 'cabinet-close'
  | 'flashlight-on'
  | 'flashlight-off'
  | 'flashlight-handling'
  | 'breathing-channel'
  | 'wind-pressure';

export interface EffectRecipe {
  bus: AudioBus;
  duration: number;
  gain: number;
}

export const EFFECT_RECIPES: Record<ProceduralEffect, EffectRecipe> = {
  'relay-click': { bus: 'interaction', duration: 0.06, gain: 0.09 },
  'radio-static': { bus: 'radio', duration: 0.3, gain: 0.12 },
  'footstep-floor': { bus: 'movement', duration: 0.11, gain: 0.11 },
  'footstep-metal': { bus: 'movement', duration: 0.14, gain: 0.1 },
  breaker: { bus: 'electrical', duration: 0.22, gain: 0.16 },
  phone: { bus: 'interaction', duration: 0.5, gain: 0.07 },
  lamp: { bus: 'interaction', duration: 0.18, gain: 0.07 },
  cassette: { bus: 'interaction', duration: 0.3, gain: 0.06 },
  chair: { bus: 'interaction', duration: 0.45, gain: 0.1 },
  electrical: { bus: 'electrical', duration: 0.8, gain: 0.035 },
  'horror-pulse': { bus: 'horror', duration: 1.6, gain: 0.14 },
  breath: { bus: 'survivor', duration: 0.75, gain: 0.035 },
  knock: { bus: 'horror', duration: 1.15, gain: 0.16 },
  'footsteps-behind': { bus: 'movement', duration: 1.15, gain: 0.12 },
  'metal-contraction': { bus: 'environment', duration: 1.8, gain: 0.07 },
  'ballast-ignition': { bus: 'electrical', duration: 1.4, gain: 0.09 },
  'radio-open': { bus: 'interaction', duration: 0.5, gain: 0.08 },
  'radio-close': { bus: 'interaction', duration: 0.35, gain: 0.08 },
  'cabinet-open': { bus: 'interaction', duration: 0.9, gain: 0.1 },
  'cabinet-close': { bus: 'interaction', duration: 0.7, gain: 0.11 },
  'flashlight-on': { bus: 'interaction', duration: 0.12, gain: 0.06 },
  'flashlight-off': { bus: 'interaction', duration: 0.1, gain: 0.06 },
  'flashlight-handling': { bus: 'interaction', duration: 0.28, gain: 0.05 },
  'breathing-channel': { bus: 'survivor', duration: 2.2, gain: 0.05 },
  'wind-pressure': { bus: 'weather', duration: 2.4, gain: 0.08 },
};
