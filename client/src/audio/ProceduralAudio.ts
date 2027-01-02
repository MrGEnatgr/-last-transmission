import type { AudioBus } from './mixer.js';
import { EFFECT_RECIPES } from './proceduralEffects.js';
import type { ProceduralEffect } from './proceduralEffects.js';
import {
  OneShotGate,
  clamp01,
  distanceGain,
  occlusionCutoff,
  occlusionGain,
} from './spatial.js';
import type { Vec3 } from './spatial.js';

export type SpatialOutputMode = 'headphones' | 'speakers';

export interface OneShotOptions {
  gain?: number;
  duration?: number;
  key?: string;
}

export interface SpatialOneShotOptions extends OneShotOptions {
  occlusion?: number;
  refDistance?: number;
  rolloffFactor?: number;
}

interface Output {
  input: AudioNode;
  nodes: AudioNode[];
}

interface ActiveShot {
  key: string;
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  remaining: number;
  finished: boolean;
}

export class ProceduralAudio {
  private readonly gate = new OneShotGate();
  private readonly activeShots = new Set<ActiveShot>();
  private ambientSources: AudioScheduledSourceNode[] = [];
  private ambientNodes: AudioNode[] = [];
  private duckGains: GainNode[] = [];
  private ambienceRequested = false;
  private receiving = false;
  private paused = false;
  private disposed = false;
  private outputMode: SpatialOutputMode = 'headphones';

  constructor(
    private readonly context: BaseAudioContext,
    private readonly buses: Record<AudioBus, GainNode>,
    private readonly listener: () => Vec3,
  ) {}

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!paused && this.ambienceRequested) this.startAmbience();
  }

  setSpatialOutputMode(mode: SpatialOutputMode): void {
    this.outputMode = mode;
  }

  startAmbience(): void {
    this.ambienceRequested = true;
    if (this.ambientSources.length > 0 || this.paused || this.disposed) return;

    const environmentDuck = this.context.createGain();
    environmentDuck.gain.value = this.receiving ? 0.2 : 1;
    environmentDuck.connect(this.buses.environment);
    const weatherDuck = this.context.createGain();
    weatherDuck.gain.value = this.receiving ? 0.2 : 1;
    weatherDuck.connect(this.buses.weather);
    this.duckGains = [environmentDuck, weatherDuck];

    const hum = this.context.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 60;
    const humGain = this.context.createGain();
    humGain.gain.value = 0.045;
    hum.connect(humGain).connect(environmentDuck);
    hum.start();

    const harmonic = this.context.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.value = 120;
    const harmonicGain = this.context.createGain();
    harmonicGain.gain.value = 0.012;
    harmonic.connect(harmonicGain).connect(environmentDuck);
    harmonic.start();

    const wind = this.context.createBufferSource();
    wind.buffer = this.createNoiseBuffer(3);
    wind.loop = true;
    const windFilter = this.context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windGain = this.context.createGain();
    windGain.gain.value = 0.05;
    wind.connect(windFilter).connect(windGain).connect(weatherDuck);
    wind.start();

    this.ambientSources = [hum, harmonic, wind];
    this.ambientNodes = [
      environmentDuck,
      weatherDuck,
      hum,
      humGain,
      harmonic,
      harmonicGain,
      wind,
      windFilter,
      windGain,
    ];
  }

  setReceiving(active: boolean): void {
    this.receiving = active;
    const target = active ? 0.2 : 1;
    for (const gain of this.duckGains) {
      gain.gain.setTargetAtTime(target, this.context.currentTime, 0.18);
    }
  }

  play(effect: ProceduralEffect, options: OneShotOptions = {}): boolean {
    if (this.paused || this.disposed) return false;
    const recipe = EFFECT_RECIPES[effect];
    const duration = this.positiveDuration(options.duration ?? recipe.duration);
    const key = options.key ?? effect;
    if (!this.gate.tryStart(key, duration, this.context.currentTime)) return false;

    let shot: ActiveShot | null = null;
    try {
      const output = this.createOutput(recipe.bus, options.gain ?? recipe.gain);
      shot = {
        key,
        nodes: output.nodes,
        sources: [],
        remaining: 0,
        finished: false,
      };
      this.activeShots.add(shot);
      this.synthesize(effect, output, shot, this.context.currentTime, duration);
      return true;
    } catch {
      if (shot) this.disposeShot(shot);
      else this.gate.release(key);
      return false;
    }
  }

  playSpatial(
    effect: ProceduralEffect,
    position: Vec3,
    options: SpatialOneShotOptions = {},
  ): boolean {
    if (this.paused || this.disposed || !this.validPosition(position)) return false;
    const recipe = EFFECT_RECIPES[effect];
    const duration = this.positiveDuration(options.duration ?? recipe.duration);
    const key = options.key ?? effect;
    if (!this.gate.tryStart(key, duration, this.context.currentTime)) return false;

    let shot: ActiveShot | null = null;
    try {
      const output = this.createOutput(recipe.bus, options.gain ?? recipe.gain, position, options);
      shot = {
        key,
        nodes: output.nodes,
        sources: [],
        remaining: 0,
        finished: false,
      };
      this.activeShots.add(shot);
      this.synthesize(effect, output, shot, this.context.currentTime, duration);
      return true;
    } catch {
      if (shot) this.disposeShot(shot);
      else this.gate.release(key);
      return false;
    }
  }

  stop(effect: ProceduralEffect): void {
    for (const shot of [...this.activeShots]) {
      if (shot.key === effect || shot.key.startsWith(`${effect}:`)) this.disposeShot(shot);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const source of this.ambientSources) {
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
    }
    for (const node of this.ambientNodes) node.disconnect();
    this.ambientSources = [];
    this.ambientNodes = [];
    this.duckGains = [];
    for (const shot of [...this.activeShots]) this.disposeShot(shot);
    this.gate.clear();
  }

  private createOutput(
    bus: AudioBus,
    gain: number,
    position?: Vec3,
    options: SpatialOneShotOptions = {},
  ): Output {
    const input = this.context.createGain();
    input.gain.value = Number.isFinite(gain) ? Math.max(0, gain) : 0;
    if (!position || typeof this.context.createPanner !== 'function') {
      input.connect(this.buses[bus]);
      return { input, nodes: [input] };
    }

    const origin = this.listener();
    const distance = Math.hypot(position.x - origin.x, position.y - origin.y, position.z - origin.z);
    const refDistance = options.refDistance ?? 1;
    const rolloffFactor = options.rolloffFactor ?? 0.65;
    const occlusion = clamp01(options.occlusion ?? 0);
    const lowpass = this.context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = occlusionCutoff(occlusion);
    const spatialGain = this.context.createGain();
    spatialGain.gain.value = distanceGain(distance, refDistance, rolloffFactor) * occlusionGain(occlusion);
    const panner = this.context.createPanner();
    panner.panningModel = this.outputMode === 'headphones' ? 'HRTF' : 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = 40;
    panner.rolloffFactor = 0;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(position.x, this.context.currentTime);
      panner.positionY.setValueAtTime(position.y, this.context.currentTime);
      panner.positionZ.setValueAtTime(position.z, this.context.currentTime);
    } else {
      panner.setPosition(position.x, position.y, position.z);
    }
    input.connect(lowpass).connect(spatialGain).connect(panner).connect(this.buses[bus]);
    return { input, nodes: [input, lowpass, spatialGain, panner] };
  }

  private synthesize(
    effect: ProceduralEffect,
    output: Output,
    shot: ActiveShot,
    start: number,
    duration: number,
  ): void {
    switch (effect) {
      case 'relay-click':
        this.tone(output, shot, start, 0.045, 0.9, 'square', 920, 140);
        break;
      case 'radio-static':
        this.noise(output, shot, start, duration, 0.9, 'bandpass', 1450, 0.8, Math.min(0.025, duration * 0.2));
        break;
      case 'footstep-floor':
        this.noise(output, shot, start, duration, 0.8, 'lowpass', 520, 0.7, 0.004);
        this.tone(output, shot, start, duration, 0.35, 'sine', 95, 45);
        break;
      case 'footstep-metal':
        this.noise(output, shot, start, duration, 0.7, 'bandpass', 1800, 1.2, 0.003);
        this.tone(output, shot, start, duration, 0.25, 'sine', 420, 120);
        break;
      case 'breaker':
        this.tone(output, shot, start, Math.min(0.12, duration), 0.9, 'square', 90, 35);
        this.noise(output, shot, start, Math.min(0.05, duration), 0.5, 'highpass', 1800, 0.7, 0.001);
        break;
      case 'phone':
        this.tone(output, shot, start, duration, 0.55, 'sawtooth', 740, 333);
        break;
      case 'lamp':
        this.tone(output, shot, start, duration, 0.7, 'square', 180, 81);
        break;
      case 'cassette':
        this.tone(output, shot, start, duration * 0.65, 0.5, 'square', 220, 99);
        this.noise(output, shot, start, Math.min(0.04, duration), 0.3, 'highpass', 1200, 0.7, 0.001);
        break;
      case 'chair':
        this.tone(output, shot, start, duration, 0.45, 'sawtooth', 62, 28);
        this.noise(output, shot, start, duration, 0.25, 'lowpass', 320, 0.7, 0.03);
        break;
      case 'electrical':
        this.tone(output, shot, start, duration, 0.35, 'sawtooth', 120, 54);
        this.tone(output, shot, start, duration, 0.2, 'sine', 60, 48);
        break;
      case 'horror-pulse':
        this.tone(output, shot, start, duration, 0.9, 'sine', 54, 31, Math.min(0.12, duration * 0.2));
        break;
      case 'breath':
        this.noise(output, shot, start, duration, 0.8, 'bandpass', 680, 0.5, Math.min(0.22, duration * 0.35));
        break;
      case 'knock':
        this.noise(output, shot, start, Math.min(0.16, duration * 0.55), 0.92, 'lowpass', 240, 0.8, 0.002);
        this.tone(output, shot, start, Math.min(0.2, duration * 0.65), 0.64, 'sine', 105, 42);
        break;
      case 'footsteps-behind':
        for (let index = 0; index < 2; index += 1) {
          const at = start + index * duration * 0.42;
          this.noise(output, shot, at, Math.min(0.18, duration * 0.25), 0.75, 'lowpass', 420, 0.7, 0.004);
          this.tone(output, shot, at, Math.min(0.2, duration * 0.28), 0.4, 'sine', 80, 40);
        }
        break;
      case 'metal-contraction':
        this.tone(output, shot, start, duration * 0.9, 0.35, 'sawtooth', 170, 62, 0.08);
        this.tone(output, shot, start, duration * 0.7, 0.12, 'sine', 930, 610, 0.02);
        this.noise(output, shot, start, duration, 0.12, 'bandpass', 320, 2, 0.12);
        break;
      case 'ballast-ignition':
        this.tone(output, shot, start, duration, 0.45, 'sawtooth', 55, 58, 0.04);
        this.noise(output, shot, start, duration, 0.35, 'bandpass', 2600, 0.8, 0.03);
        for (let index = 0; index < 3; index += 1) {
          this.tone(output, shot, start + index * 0.12, 0.07, 0.25, 'square', 120, 90);
        }
        break;
      case 'radio-open':
        this.tone(output, shot, start, 0.08, 0.6, 'square', 180, 90);
        this.noise(output, shot, start, duration * 0.75, 0.5, 'bandpass', 1450, 0.8, 0.08);
        break;
      case 'radio-close':
        this.tone(output, shot, start, 0.07, 0.7, 'square', 120, 50);
        this.noise(output, shot, start, duration * 0.5, 0.4, 'bandpass', 1450, 0.8, 0.01);
        this.tone(output, shot, start, duration * 0.7, 0.4, 'sine', 80, 35);
        break;
      case 'cabinet-open':
        this.tone(output, shot, start, 0.06, 0.65, 'square', 180, 80);
        this.noise(output, shot, start, duration * 0.75, 0.35, 'bandpass', 800, 1.4, 0.04);
        this.tone(output, shot, start, duration * 0.8, 0.2, 'sawtooth', 140, 80, 0.06);
        break;
      case 'cabinet-close':
        this.tone(output, shot, start, 0.06, 0.7, 'square', 160, 70);
        this.noise(output, shot, start, duration * 0.4, 0.5, 'lowpass', 300, 0.7, 0.003);
        this.tone(output, shot, start, duration * 0.7, 0.5, 'sine', 80, 35);
        break;
      case 'flashlight-on':
      case 'flashlight-off':
        this.tone(output, shot, start, 0.035, 0.65, 'square', 2200, 900);
        this.tone(output, shot, start + Math.min(0.045, duration * 0.4), 0.035, 0.5, 'square', 1600, 650);
        this.tone(output, shot, start, 0.05, 0.2, 'sine', effect === 'flashlight-on' ? 1800 : 900, effect === 'flashlight-on' ? 900 : 500);
        break;
      case 'flashlight-handling':
        this.noise(output, shot, start, duration, 0.25, 'highpass', 1800, 0.7, 0.01);
        this.tone(output, shot, start + duration * 0.6, 0.035, 0.55, 'square', 1700, 700);
        break;
      case 'breathing-channel':
        this.noise(output, shot, start, duration * 0.42, 0.8, 'bandpass', 520, 0.5, duration * 0.15);
        this.noise(output, shot, start + duration * 0.52, duration * 0.42, 0.65, 'bandpass', 520, 0.5, duration * 0.15);
        break;
      case 'wind-pressure':
        this.noise(output, shot, start, duration, 0.8, 'lowpass', 360, 0.7, duration * 0.25);
        this.tone(output, shot, start, duration, 0.2, 'sine', 42, 30, duration * 0.2);
        break;
    }
  }

  private tone(
    output: Output,
    shot: ActiveShot,
    start: number,
    duration: number,
    amplitude: number,
    type: OscillatorType,
    frequency: number,
    endFrequency: number,
    attack = 0.004,
  ): void {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const end = start + Math.max(0.01, duration);
    const attackTime = Math.min(Math.max(0.001, attack), Math.max(0.001, duration * 0.45));
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, amplitude), start + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(output.input);
    shot.nodes.push(oscillator, gain);
    this.scheduleSource(oscillator, shot, start, end);
  }

  private noise(
    output: Output,
    shot: ActiveShot,
    start: number,
    duration: number,
    amplitude: number,
    filterType: BiquadFilterType,
    frequency: number,
    q: number,
    attack = 0.005,
  ): void {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const end = start + Math.max(0.01, duration);
    const attackTime = Math.min(Math.max(0.001, attack), Math.max(0.001, duration * 0.45));
    source.buffer = this.createNoiseBuffer(Math.max(0.02, duration + 0.02));
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0001, amplitude), start + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter).connect(gain).connect(output.input);
    shot.nodes.push(source, filter, gain);
    this.scheduleSource(source, shot, start, end);
  }

  private scheduleSource(
    source: AudioScheduledSourceNode,
    shot: ActiveShot,
    start: number,
    end: number,
  ): void {
    shot.sources.push(source);
    shot.remaining += 1;
    source.onended = () => {
      shot.remaining -= 1;
      if (shot.remaining === 0) this.finishShot(shot);
    };
    source.start(start);
    source.stop(end);
  }

  private finishShot(shot: ActiveShot): void {
    if (shot.finished) return;
    shot.finished = true;
    for (const node of shot.nodes) node.disconnect();
    this.activeShots.delete(shot);
    this.gate.release(shot.key);
  }

  private disposeShot(shot: ActiveShot): void {
    if (shot.finished) return;
    shot.finished = true;
    for (const source of shot.sources) {
      source.onended = null;
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
    }
    for (const node of shot.nodes) node.disconnect();
    this.activeShots.delete(shot);
    this.gate.release(shot.key);
  }

  private positiveDuration(duration: number): number {
    return Number.isFinite(duration) ? Math.max(0.01, duration) : 0.01;
  }

  private validPosition(position: Vec3): boolean {
    return [position.x, position.y, position.z].every(Number.isFinite);
  }

  private createNoiseBuffer(durationSeconds: number): AudioBuffer {
    const frameCount = Math.max(1, Math.floor(this.context.sampleRate * durationSeconds));
    const buffer = this.context.createBuffer(1, frameCount, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) data[index] = Math.random() * 2 - 1;
    return buffer;
  }
}
