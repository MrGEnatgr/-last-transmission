import { afterEach, describe, expect, it, vi } from 'vitest';
import { RadioAudio } from './RadioAudio.js';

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

class FakeGain extends FakeNode { gain = new FakeParam(); }
class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}
class FakeCompressor extends FakeNode {
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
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
class FakeListener {
  positionX = new FakeParam();
  positionY = new FakeParam();
  positionZ = new FakeParam();
  forwardX = new FakeParam();
  forwardY = new FakeParam();
  forwardZ = new FakeParam();
  upX = new FakeParam();
  upY = new FakeParam();
  upZ = new FakeParam();
  setPosition = vi.fn();
  setOrientation = vi.fn();
}

class FakeAudioContext {
  static latest: FakeAudioContext;
  currentTime = 2;
  sampleRate = 48_000;
  state: AudioContextState = 'suspended';
  destination = new FakeNode();
  listener = new FakeListener();
  gains: FakeGain[] = [];
  panners: FakePanner[] = [];
  sources: FakeSource[] = [];
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createBiquadFilter() { return new FakeFilter(); }
  createDynamicsCompressor() { return new FakeCompressor(); }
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
  decodeAudioData = vi.fn(async () => this.createBuffer(1, 8));
  suspend = vi.fn(async () => { this.state = 'suspended'; });
  resume = vi.fn(async () => { this.state = 'running'; });
  close = vi.fn(async () => { this.state = 'closed'; });

  constructor() {
    FakeAudioContext.latest = this;
  }
}

function installContext() {
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('AudioContext', FakeAudioContext);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('RadioAudio M4 spatial API', () => {
  it('sets an individual bus through the shared mixer', async () => {
    installContext();
    expect(typeof window).not.toBe('undefined');
    expect('AudioContext' in window).toBe(true);
    const radio = new RadioAudio({ isSupported: () => false, speak: vi.fn(), cancel: vi.fn() });
    await radio.unlock();
    const context = FakeAudioContext.latest;

    radio.setBusVolume('horror', 0.5);

    const horrorGain = context.gains[8];
    expect(horrorGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.25, context.currentTime, 0.02);
    radio.dispose();
  });

  it('creates a spatial emitter and suppresses an identical overlap', async () => {
    installContext();
    const radio = new RadioAudio({ isSupported: () => false, speak: vi.fn(), cancel: vi.fn() });
    await radio.unlock();
    const context = FakeAudioContext.latest;
    const pannerCount = context.panners.length;

    expect(radio.playSpatialOneShot('knock', { x: 2, y: 1, z: 3 })).toBe(true);
    expect(radio.playSpatialOneShot('knock', { x: 2, y: 1, z: 3 })).toBe(false);
    expect(context.panners).toHaveLength(pannerCount + 1);
    expect(context.panners.at(-1)?.positionX.value).toBe(2);
    radio.dispose();
  });

  it('places scripted footsteps behind the synchronized listener', async () => {
    installContext();
    const radio = new RadioAudio({ isSupported: () => false, speak: vi.fn(), cancel: vi.fn() });
    await radio.unlock();
    const context = FakeAudioContext.latest;
    radio.setSpatialListener(1, 2, 3, 0, -1);

    expect(radio.playFootstepsBehind()).toBe(true);
    const panner = context.panners.at(-1);
    expect(panner?.positionX.value).toBe(1);
    expect(panner?.positionY.value).toBe(2);
    expect(panner?.positionZ.value).toBeCloseTo(4.8);
    radio.dispose();
  });

  it('switches spatial rendering for speakers and headphones', async () => {
    installContext();
    const radio = new RadioAudio({ isSupported: () => false, speak: vi.fn(), cancel: vi.fn() });
    await radio.unlock();
    const context = FakeAudioContext.latest;

    radio.setSpatialOutputMode('speakers');
    expect(context.panners[0].panningModel).toBe('equalpower');
    radio.playSpatialOneShot('knock', { x: 1, y: 1, z: 1 });
    expect(context.panners.at(-1)?.panningModel).toBe('equalpower');

    radio.setSpatialOutputMode('headphones');
    expect(context.panners[0].panningModel).toBe('HRTF');
    radio.dispose();
  });

  it('pauses and resumes the context without cancelling speech', async () => {
    installContext();
    const synthesis = { isSupported: () => false, speak: vi.fn(), cancel: vi.fn() };
    const radio = new RadioAudio(synthesis);
    await radio.unlock();
    const context = FakeAudioContext.latest;
    context.resume.mockClear();

    await radio.pause();
    expect(context.suspend).toHaveBeenCalledTimes(1);
    await radio.resume();
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(synthesis.cancel).not.toHaveBeenCalled();
    radio.dispose();
  });

  it('pauses speech timers without dropping the pending line or watchdog', async () => {
    vi.useFakeTimers();
    installContext();
    const synthesis = { isSupported: () => true, speak: vi.fn(), cancel: vi.fn() };
    const radio = new RadioAudio(synthesis);
    const onEnd = vi.fn();
    await radio.unlock();

    radio.speak('Control?', 'ward', { onEnd });
    await vi.advanceTimersByTimeAsync(100);
    await radio.pause();
    await vi.advanceTimersByTimeAsync(1000);
    expect(synthesis.speak).not.toHaveBeenCalled();

    await radio.resume();
    await vi.advanceTimersByTimeAsync(40);
    expect(synthesis.speak).toHaveBeenCalledTimes(1);

    await radio.pause();
    await vi.advanceTimersByTimeAsync(9000);
    expect(onEnd).not.toHaveBeenCalled();
    await radio.resume();
    await vi.advanceTimersByTimeAsync(8000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    radio.dispose();
  });

  it('closes the context and tolerates repeated disposal', async () => {
    installContext();
    const radio = new RadioAudio({ isSupported: () => false, speak: vi.fn(), cancel: vi.fn() });
    await radio.unlock();
    const context = FakeAudioContext.latest;

    radio.dispose();
    radio.dispose();

    expect(context.close).toHaveBeenCalledTimes(1);
  });
});
