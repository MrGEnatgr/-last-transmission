import type { SurvivorId } from '@dead-air/shared';
import { BrowserSpeechSynthesisProvider } from '../speech/BrowserSpeechSynthesisProvider';
import type { SpeechSynthesisProvider, SynthesisCallbacks } from '../speech/types.js';
import { createAudioMixer, DEFAULT_BUS_VOLUMES, volumeToGain } from './mixer.js';
import type { AudioBus, AudioMixer } from './mixer.js';
import { ProceduralAudio } from './ProceduralAudio.js';
import type { OneShotOptions, SpatialOneShotOptions, SpatialOutputMode } from './ProceduralAudio.js';
import { EFFECT_RECIPES } from './proceduralEffects.js';
import type { ProceduralEffect } from './proceduralEffects.js';
import { getRadioProfile } from './radioProfiles.js';
import type { RadioProfile } from './radioProfiles.js';
import { insertSequenced, isNextSequenced } from './queueOrder.js';
import type { Sequenced } from './queueOrder.js';
import type { Vec3 } from './spatial.js';

interface QueuedAudio {
  buffer: AudioBuffer;
  survivorId: SurvivorId;
  callbacks: SynthesisCallbacks;
}

interface ActiveAudio extends QueuedAudio {
  source: AudioBufferSourceNode;
  staticSource: AudioBufferSourceNode;
  staticGain: GainNode;
  analyser: AnalyserNode;
  samples: Uint8Array<ArrayBuffer>;
  frame: number;
  nodes: AudioNode[];
  profile: RadioProfile;
}

export function speechWatchdogDurationMs(text: string): number {
  return Math.max(8_000, Math.min(60_000, 2_500 + text.length * 90));
}

export class RadioAudio {
  private context: AudioContext | null = null;
  private mixer: AudioMixer | null = null;
  private procedural: ProceduralAudio | null = null;
  private radioGain: GainNode | null = null;
  private radioAudibilityGain: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private radioPanner: PannerNode | null = null;
  private listenerPosition = { x: 0, y: 0, z: 0 };
  private listenerForward = { x: 0, z: -1 };
  private radioPosition = { x: 3.62, y: 1.2, z: 0.57 };
  private radioAudibility = 1;
  private radioOccluded = false;
  private busVolumes: Partial<Record<AudioBus, number>> = {};
  private spatialOutputMode: SpatialOutputMode = 'headphones';
  private paused = false;
  private disposed = false;
  private readonly synthesis: SpeechSynthesisProvider;
  private speakTimer: number | null = null;
  private speakTimerCallback: (() => void) | null = null;
  private speakTimerDue: number | null = null;
  private speechWatchdog: number | null = null;
  private speechWatchdogCallback: (() => void) | null = null;
  private speechWatchdogDue: number | null = null;
  private receiving = false;
  private playbackGeneration = 0;
  private playbackSequence = 0;
  private nextSequence = 1;
  private queue: Sequenced<QueuedAudio>[] = [];
  private failedSequences = new Set<number>();
  private active: ActiveAudio | null = null;

  constructor(synthesis: SpeechSynthesisProvider = new BrowserSpeechSynthesisProvider()) {
    this.synthesis = synthesis;
  }

  async unlock(): Promise<void> {
    if (this.disposed) return;
    this.ensureContext();
    if (!this.paused && this.context?.state === 'suspended') await this.context.resume();
  }

  startAmbience(): void {
    this.ensureContext();
    this.procedural?.startAmbience();
  }

  playRelayClick(): void {
    this.ensureContext();
    this.procedural?.play('relay-click');
  }

  playStatic(durationSeconds = 0.3): void {
    this.ensureContext();
    this.procedural?.playSpatial('radio-static', this.radioPosition, {
      duration: Math.max(0.1, durationSeconds),
      gain: EFFECT_RECIPES['radio-static'].gain * this.radioAudibility,
      occlusion: this.radioOccluded ? 1 : 0,
    });
  }

  setReceiving(active: boolean): void {
    this.receiving = active;
    this.procedural?.setReceiving(active);
  }

  speak(text: string, survivorId: SurvivorId, callbacks: SynthesisCallbacks = {}): void {
    this.cancelSpeech();
    const generation = this.playbackGeneration;
    let finished = false;
    const clearWatchdog = () => {
      this.clearSpeechWatchdog();
    };
    const finish = () => {
      if (finished || generation !== this.playbackGeneration) return;
      finished = true;
      clearWatchdog();
      this.playStatic(0.16);
      this.setReceiving(false);
      callbacks.onEnd?.();
    };
    const fail = (message: string) => {
      if (finished || generation !== this.playbackGeneration) return;
      finished = true;
      clearWatchdog();
      this.setReceiving(false);
      callbacks.onError?.(message);
      callbacks.onEnd?.();
    };
    this.playRelayClick();
    this.playStatic(0.22);
    this.setReceiving(true);
    this.scheduleSpeakTimer(() => {
      if (generation !== this.playbackGeneration) return;
      this.synthesis.speak(text, survivorId, {
        onStart: callbacks.onStart,
        onEnd: finish,
        onError: fail,
      });
      this.scheduleSpeechWatchdog(finish, speechWatchdogDurationMs(text));
    }, 140);
  }

  playAudioBuffer(audio: ArrayBuffer, survivorId: SurvivorId, callbacks: SynthesisCallbacks = {}): void {
    const context = this.ensureContext();
    if (!context) {
      callbacks.onError?.('Web Audio is unavailable.');
      callbacks.onEnd?.();
      return;
    }
    const generation = this.playbackGeneration;
    const sequence = ++this.playbackSequence;
    this.setReceiving(true);
    void context.decodeAudioData(audio.slice(0)).then((buffer) => {
      if (generation !== this.playbackGeneration) return;
      insertSequenced(this.queue, { sequence, value: { buffer, survivorId, callbacks } });
      this.startNext();
    }).catch(() => {
      if (generation !== this.playbackGeneration) return;
      this.failedSequences.add(sequence);
      this.advanceFailedSequences();
      if (!this.active && this.queue.length === 0) this.setReceiving(false);
      callbacks.onError?.('Generated radio audio could not be decoded.');
      this.startNext();
    });
  }

  cancelSpeech(): void {
    this.playbackGeneration += 1;
    this.clearSpeakTimer();
    this.clearSpeechWatchdog();
    this.synthesis.cancel();
    this.stopActive();
    this.queue = [];
    this.failedSequences.clear();
    this.nextSequence = this.playbackSequence + 1;
    this.setReceiving(false);
  }

  isReceiving(): boolean {
    return this.receiving;
  }

  setSpatialListener(x: number, y: number, z: number, forwardX: number, forwardZ: number): void {
    this.listenerPosition = { x, y, z };
    const forwardLength = Math.hypot(forwardX, forwardZ) || 1;
    this.listenerForward = { x: forwardX / forwardLength, z: forwardZ / forwardLength };
    this.updateFallbackVolume();
    const context = this.context;
    if (!context) return;
    const listener = context.listener;
    const now = context.currentTime;
    if (listener.positionX) {
      listener.positionX.setValueAtTime(x, now);
      listener.positionY.setValueAtTime(y, now);
      listener.positionZ.setValueAtTime(z, now);
      listener.forwardX.setValueAtTime(forwardX, now);
      listener.forwardY.setValueAtTime(0, now);
      listener.forwardZ.setValueAtTime(forwardZ, now);
      listener.upX.setValueAtTime(0, now);
      listener.upY.setValueAtTime(1, now);
      listener.upZ.setValueAtTime(0, now);
    } else {
      listener.setPosition(x, y, z);
      listener.setOrientation(forwardX, 0, forwardZ, 0, 1, 0);
    }
  }

  setRadioEmitter(x: number, y: number, z: number): void {
    this.radioPosition = { x, y, z };
    const context = this.context;
    if (!context || !this.radioPanner) return;
    const now = context.currentTime;
    if (this.radioPanner.positionX) {
      this.radioPanner.positionX.setValueAtTime(x, now);
      this.radioPanner.positionY.setValueAtTime(y, now);
      this.radioPanner.positionZ.setValueAtTime(z, now);
    } else {
      this.radioPanner.setPosition(x, y, z);
    }
    this.updateFallbackVolume();
  }

  setRadioAudibility(gain: number, occluded: boolean): void {
    const context = this.context;
    if (!context || !this.radioAudibilityGain || !this.radioFilter) return;
    this.radioAudibility = Math.max(0.03, Math.min(1, gain));
    this.radioOccluded = occluded;
    const now = context.currentTime;
    this.radioAudibilityGain.gain.setTargetAtTime(this.radioAudibility, now, 0.08);
    this.radioFilter.frequency.setTargetAtTime(occluded ? 850 : 3400, now, 0.12);
    this.updateFallbackVolume();
  }

  playFootstep(surface: 'floor' | 'metal' = 'floor'): void {
    this.playOneShot(surface === 'metal' ? 'footstep-metal' : 'footstep-floor');
  }

  playEquipment(kind: 'breaker' | 'phone' | 'lamp' | 'cassette' | 'chair' | 'electrical'): void {
    this.playOneShot(kind);
  }

  playHorrorPulse(): void {
    this.playOneShot('horror-pulse');
  }

  playBreath(): void {
    this.playOneShot('breath');
  }

  setBusVolume(bus: AudioBus, volume: number): void {
    this.busVolumes[bus] = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
    this.mixer?.setVolume(bus, this.busVolumes[bus] ?? 0);
    this.updateFallbackVolume();
  }

  setSpatialOutputMode(mode: SpatialOutputMode): void {
    this.spatialOutputMode = mode;
    this.procedural?.setSpatialOutputMode(mode);
    if (this.radioPanner) this.radioPanner.panningModel = mode === 'headphones' ? 'HRTF' : 'equalpower';
  }

  playOneShot(effect: ProceduralEffect, options: OneShotOptions = {}): boolean {
    this.ensureContext();
    return this.procedural?.play(effect, options) ?? false;
  }

  playSpatialOneShot(
    effect: ProceduralEffect,
    position: Vec3,
    options: SpatialOneShotOptions = {},
  ): boolean {
    this.ensureContext();
    return this.procedural?.playSpatial(effect, position, options) ?? false;
  }

  playKnock(position: Vec3, options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('knock', position, options);
  }

  playFootstepsBehind(options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('footsteps-behind', this.behindListener(1.8), options);
  }

  playMetalContraction(position: Vec3, options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('metal-contraction', position, options);
  }

  playBallastIgnition(position: Vec3, options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('ballast-ignition', position, options);
  }

  playRadioOpen(options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('radio-open', this.radioPosition, options);
  }

  playRadioClose(options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('radio-close', this.radioPosition, options);
  }

  playChair(position?: Vec3, options: SpatialOneShotOptions = {}): boolean {
    return position
      ? this.playSpatialOneShot('chair', position, options)
      : this.playOneShot('chair', options);
  }

  playCabinet(open: boolean, position: Vec3, options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot(open ? 'cabinet-open' : 'cabinet-close', position, options);
  }

  playFlashlight(
    state: 'on' | 'off' | 'handling',
    position?: Vec3,
    options: SpatialOneShotOptions = {},
  ): boolean {
    const effect = state === 'on'
      ? 'flashlight-on'
      : state === 'off'
        ? 'flashlight-off'
        : 'flashlight-handling';
    return position
      ? this.playSpatialOneShot(effect, position, options)
      : this.playOneShot(effect, options);
  }

  playBreathingChannel(options: SpatialOneShotOptions = {}): boolean {
    return this.playSpatialOneShot('breathing-channel', this.radioPosition, options);
  }

  playWindPressure(position?: Vec3, options: SpatialOneShotOptions = {}): boolean {
    return position
      ? this.playSpatialOneShot('wind-pressure', position, options)
      : this.playOneShot('wind-pressure', options);
  }

  async pause(): Promise<void> {
    if (this.disposed || this.paused) return;
    this.paused = true;
    this.procedural?.setPaused(true);
    this.suspendSpeakTimer();
    this.suspendSpeechWatchdog();
    if (this.context?.state === 'running') await this.context.suspend();
  }

  async resume(): Promise<void> {
    if (this.disposed || !this.paused) return;
    this.paused = false;
    this.procedural?.setPaused(false);
    if (this.context?.state === 'suspended') await this.context.resume();
    this.startSpeakTimer();
    this.startSpeechWatchdog();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelSpeech();
    this.procedural?.dispose();
    this.procedural = null;
    this.mixer?.dispose();
    this.mixer = null;
    this.radioAudibilityGain?.disconnect();
    this.radioFilter?.disconnect();
    this.radioPanner?.disconnect();
    this.radioGain = null;
    this.radioAudibilityGain = null;
    this.radioFilter = null;
    this.radioPanner = null;
    const context = this.context;
    this.context = null;
    void context?.close();
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined' || !('AudioContext' in window)) return null;
    if (this.context) return this.context;

    const context = new window.AudioContext();
    this.context = context;
    this.mixer = createAudioMixer(context, context.destination);
    for (const [bus, volume] of Object.entries(this.busVolumes)) {
      this.mixer.setVolume(bus as AudioBus, volume);
    }
    this.procedural = new ProceduralAudio(context, this.mixer.buses, () => this.listenerPosition);
    this.procedural.setPaused(this.paused);
    this.procedural.setSpatialOutputMode(this.spatialOutputMode);
    this.procedural.setReceiving(this.receiving);

    this.radioGain = this.mixer.buses.radio;
    this.radioAudibilityGain = context.createGain();
    this.radioAudibilityGain.gain.value = this.radioAudibility;
    this.radioFilter = this.context.createBiquadFilter();
    this.radioFilter.type = 'lowpass';
    this.radioFilter.frequency.value = 3400;
    this.radioPanner = this.context.createPanner();
    this.radioPanner.panningModel = this.spatialOutputMode === 'headphones' ? 'HRTF' : 'equalpower';
    this.radioPanner.distanceModel = 'inverse';
    this.radioPanner.refDistance = 1;
    this.radioPanner.maxDistance = 30;
    this.radioPanner.rolloffFactor = 0.65;
    this.radioAudibilityGain.connect(this.radioFilter).connect(this.radioPanner).connect(this.radioGain);
    this.setRadioEmitter(this.radioPosition.x, this.radioPosition.y, this.radioPosition.z);
    this.setSpatialListener(
      this.listenerPosition.x,
      this.listenerPosition.y,
      this.listenerPosition.z,
      this.listenerForward.x,
      this.listenerForward.z,
    );
    return context;
  }

  private updateFallbackVolume(): void {
    const distance = Math.hypot(
      this.listenerPosition.x - this.radioPosition.x,
      this.listenerPosition.y - this.radioPosition.y,
      this.listenerPosition.z - this.radioPosition.z,
    );
    const distanceGain = Math.max(0.06, Math.min(1, 1 / (1 + distance * 0.28)));
    const masterVolume = volumeToGain(this.busVolumes.master ?? DEFAULT_BUS_VOLUMES.master);
    const radioVolume = volumeToGain(this.busVolumes.radio ?? DEFAULT_BUS_VOLUMES.radio);
    this.synthesis.setVolumeScale?.(
      distanceGain * this.radioAudibility * (this.radioOccluded ? 0.55 : 1) * masterVolume * radioVolume,
    );
  }

  private startNext(): void {
    this.advanceFailedSequences();
    if (this.active || this.queue.length === 0) return;
    if (!isNextSequenced(this.queue, this.nextSequence)) return;
    const context = this.context;
    const radioInput = this.radioAudibilityGain;
    if (!context || !radioInput) return;
    const next = this.queue.shift()?.value;
    if (!next) return;
    this.nextSequence += 1;

    const profile = getRadioProfile(next.survivorId);
    const source = context.createBufferSource();
    source.buffer = next.buffer;
    const highpass = context.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = profile.highpass;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = profile.lowpass;
    const shaper = context.createWaveShaper();
    shaper.curve = this.createSoftClipCurve(profile.saturation);
    shaper.oversample = '2x';
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;
    const voiceGain = context.createGain();
    voiceGain.gain.value = profile.outputGain;
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(highpass).connect(lowpass).connect(shaper).connect(compressor).connect(voiceGain).connect(analyser).connect(radioInput);

    const staticSource = context.createBufferSource();
    staticSource.buffer = this.createNoiseBuffer(1);
    staticSource.loop = true;
    const staticFilter = context.createBiquadFilter();
    staticFilter.type = 'bandpass';
    staticFilter.frequency.value = 1800;
    staticFilter.Q.value = 0.7;
    const staticGain = context.createGain();
    staticGain.gain.value = profile.staticLevel;
    staticSource.connect(staticFilter).connect(staticGain).connect(radioInput);

    const active: ActiveAudio = {
      ...next,
      source,
      staticSource,
      staticGain,
      analyser,
      samples: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
      frame: 0,
      nodes: [source, highpass, lowpass, shaper, compressor, voiceGain, analyser, staticSource, staticFilter, staticGain],
      profile,
    };
    this.active = active;
    source.onended = () => this.finishActive(active);
    this.playRelayClick();
    this.playStatic(0.12);
    this.setReceiving(true);
    source.start();
    staticSource.start();
    active.callbacks.onStart?.();

    const updateStatic = () => {
      if (this.active !== active) return;
      analyser.getByteTimeDomainData(active.samples);
      let sum = 0;
      for (const sample of active.samples) {
        const normalized = (sample - 128) / 128;
        sum += normalized * normalized;
      }
      const rms = Math.sqrt(sum / active.samples.length);
      const level = active.profile.staticLevel * (0.35 + (1 - Math.min(1, rms * 4)) * 0.65);
      active.staticGain.gain.setTargetAtTime(level, context.currentTime, 0.08);
      active.frame = requestAnimationFrame(updateStatic);
    };
    active.frame = requestAnimationFrame(updateStatic);
  }

  private advanceFailedSequences(): void {
    while (this.failedSequences.delete(this.nextSequence)) this.nextSequence += 1;
  }

  private finishActive(active: ActiveAudio): void {
    if (this.active !== active) return;
    this.active = null;
    cancelAnimationFrame(active.frame);
    try { active.staticSource.stop(); } catch { /* already stopped */ }
    for (const node of active.nodes) node.disconnect();
    this.playStatic(0.16);
    if (this.queue.length === 0) this.setReceiving(false);
    active.callbacks.onEnd?.();
    this.startNext();
  }

  private stopActive(): void {
    const active = this.active;
    if (!active) return;
    this.active = null;
    active.source.onended = null;
    cancelAnimationFrame(active.frame);
    try { active.source.stop(); } catch { /* already stopped */ }
    try { active.staticSource.stop(); } catch { /* already stopped */ }
    for (const node of active.nodes) node.disconnect();
  }

  private behindListener(distance: number): Vec3 {
    return {
      x: this.listenerPosition.x - this.listenerForward.x * distance,
      y: this.listenerPosition.y,
      z: this.listenerPosition.z - this.listenerForward.z * distance,
    };
  }

  private scheduleSpeakTimer(callback: () => void, delayMs: number): void {
    this.clearSpeakTimer();
    this.speakTimerCallback = callback;
    this.speakTimerDue = Date.now() + delayMs;
    this.startSpeakTimer();
  }

  private startSpeakTimer(): void {
    if (this.paused || this.speakTimer !== null || !this.speakTimerCallback || this.speakTimerDue === null) return;
    const delay = Math.max(0, this.speakTimerDue - Date.now());
    this.speakTimer = window.setTimeout(() => {
      this.speakTimer = null;
      const callback = this.speakTimerCallback;
      this.speakTimerCallback = null;
      this.speakTimerDue = null;
      callback?.();
    }, delay);
  }

  private suspendSpeakTimer(): void {
    if (this.speakTimer === null) return;
    window.clearTimeout(this.speakTimer);
    this.speakTimer = null;
  }

  private clearSpeakTimer(): void {
    this.suspendSpeakTimer();
    this.speakTimerCallback = null;
    this.speakTimerDue = null;
  }

  private scheduleSpeechWatchdog(callback: () => void, delayMs: number): void {
    this.clearSpeechWatchdog();
    this.speechWatchdogCallback = callback;
    this.speechWatchdogDue = Date.now() + delayMs;
    this.startSpeechWatchdog();
  }

  private startSpeechWatchdog(): void {
    if (this.paused || this.speechWatchdog !== null || !this.speechWatchdogCallback || this.speechWatchdogDue === null) return;
    const delay = Math.max(0, this.speechWatchdogDue - Date.now());
    this.speechWatchdog = window.setTimeout(() => {
      this.speechWatchdog = null;
      const callback = this.speechWatchdogCallback;
      this.speechWatchdogCallback = null;
      this.speechWatchdogDue = null;
      callback?.();
    }, delay);
  }

  private suspendSpeechWatchdog(): void {
    if (this.speechWatchdog === null) return;
    window.clearTimeout(this.speechWatchdog);
    this.speechWatchdog = null;
  }

  private clearSpeechWatchdog(): void {
    this.suspendSpeechWatchdog();
    this.speechWatchdogCallback = null;
    this.speechWatchdogDue = null;
  }

  private createSoftClipCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const curve = new Float32Array(samples);
    const drive = 1 + amount * 8;
    const normalization = Math.tanh(drive);
    for (let index = 0; index < samples; index += 1) {
      const x = (index * 2) / (samples - 1) - 1;
      curve[index] = Math.tanh(x * drive) / normalization;
    }
    return curve;
  }

  private createNoiseBuffer(durationSeconds: number): AudioBuffer {
    const context = this.ensureContext();
    if (!context) throw new Error('Audio context unavailable.');
    const frameCount = Math.max(1, Math.floor(context.sampleRate * durationSeconds));
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }
}
