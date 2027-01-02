import { describe, expect, it, vi } from 'vitest';
import { ProceduralAudio } from './ProceduralAudio.js';
import type { AudioBus } from './mixer.js';

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn((value: number) => { this.value = value; });
  setTargetAtTime = vi.fn((value: number) => { this.value = value; });
  linearRampToValueAtTime = vi.fn((value: number) => { this.value = value; });
  exponentialRampToValueAtTime = vi.fn((value: number) => { this.value = value; });
  cancelScheduledValues = vi.fn();
}

class FakeNode {
  connect = vi.fn((destination: FakeNode) => destination);
  disconnect = vi.fn();
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakePanner extends FakeNode {
  panningModel = 'equalpower';
  distanceModel = 'inverse';
  refDistance = 1;
  maxDistance = 30;
  rolloffFactor = 0.65;
  positionX = new FakeParam();
  positionY = new FakeParam();
  positionZ = new FakeParam();
  setPosition = vi.fn();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  type = 'sine';
  frequency = new FakeParam();
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
}

class FakeContext {
  currentTime = 4;
  sampleRate = 48_000;
  destination = new FakeNode();
  gains: FakeGain[] = [];
  panners: FakePanner[] = [];
  sources: FakeSource[] = [];
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createBiquadFilter() { return new FakeFilter(); }
  createPanner() {
    const panner = new FakePanner();
    this.panners.push(panner);
    return panner;
  }
  createOscillator() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
}

function createHarness() {
  const context = new FakeContext();
  const buses = Object.fromEntries(
    ['environment', 'weather', 'electrical', 'radio', 'survivor', 'movement', 'interaction', 'horror', 'accessibility']
      .map((bus) => [bus, context.createGain()]),
  ) as Record<AudioBus, FakeGain>;
  const procedural = new ProceduralAudio(
    context as unknown as AudioContext,
    buses as unknown as Record<AudioBus, GainNode>,
    () => ({ x: 0, y: 0, z: 0 }),
  );
  return { context, buses, procedural };
}

describe('ProceduralAudio graph', () => {
  it('spatializes a one-shot and rejects an identical overlap', () => {
    const { context, procedural } = createHarness();

    expect(procedural.playSpatial('knock', { x: 2, y: 1, z: 3 }, { occlusion: 0.5 })).toBe(true);
    expect(procedural.playSpatial('knock', { x: 2, y: 1, z: 3 })).toBe(false);
    expect(context.panners).toHaveLength(1);
    expect(context.panners[0].positionX.value).toBe(2);
    expect(context.panners[0].positionY.value).toBe(1);
    expect(context.panners[0].positionZ.value).toBe(3);
  });

  it('starts ambience once and ducks it without replacing bus volume', () => {
    const { context, procedural } = createHarness();

    const gainCount = context.gains.length;
    procedural.startAmbience();
    const sourceCount = context.sources.length;
    const duckGains = context.gains.slice(gainCount, gainCount + 2);
    procedural.startAmbience();
    expect(context.sources).toHaveLength(sourceCount);

    procedural.setReceiving(true);
    expect(duckGains).toHaveLength(2);
    expect(duckGains.every((gain) => gain.gain.setTargetAtTime.mock.calls.length > 0)).toBe(true);
  });

  it('cleans up a partially created shot when synthesis throws', () => {
    const { context, procedural } = createHarness();
    const createOscillator = context.createOscillator.bind(context);
    const gainCount = context.gains.length;
    context.createOscillator = vi.fn(() => { throw new Error('synthesis failed'); });

    expect(procedural.play('relay-click')).toBe(false);
    expect(context.gains[gainCount].disconnect).toHaveBeenCalled();

    context.createOscillator = createOscillator;
    expect(procedural.play('relay-click')).toBe(true);
    procedural.dispose();
  });

  it('stops and disconnects resources on dispose', () => {
    const { context, procedural } = createHarness();
    procedural.startAmbience();
    procedural.play('relay-click');

    const sources = [...context.sources];
    procedural.dispose();

    expect(sources.every((source) => source.stop.mock.calls.length > 0)).toBe(true);
    expect(sources.every((source) => source.disconnect.mock.calls.length > 0)).toBe(true);
  });
});
