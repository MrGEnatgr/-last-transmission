import type { SurvivorId } from '@dead-air/shared';
import { BrowserSpeechSynthesisProvider } from '../speech/BrowserSpeechSynthesisProvider';
import type { SpeechSynthesisProvider, SynthesisCallbacks } from '../speech/types.js';
import { getRadioProfile } from './radioProfiles.js';
import type { RadioProfile } from './radioProfiles.js';
import { insertSequenced, isNextSequenced } from './queueOrder.js';
import type { Sequenced } from './queueOrder.js';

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
  private master: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private radioPanner: PannerNode | null = null;
  private equipmentGain: GainNode | null = null;
  private footstepGain: GainNode | null = null;
  private horrorGain: GainNode | null = null;
  private breathingGain: GainNode | null = null;
  private listenerPosition = { x: 0, y: 0, z: 0 };
  private radioPosition = { x: 3.62, y: 1.2, z: 0.57 };
  private radioAudibility = 1;
  private radioOccluded = false;
  private ambientSources: AudioScheduledSourceNode[] = [];
  private readonly synthesis: SpeechSynthesisProvider;
  private speakTimer: number | null = null;
  private speechWatchdog: number | null = null;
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
    this.ensureContext();
    if (this.context?.state === 'suspended') await this.context.resume();
  }

  startAmbience(): void {
    const context = this.ensureContext();
    const ambienceGain = this.ambienceGain;
    if (!context || !ambienceGain || this.ambientSources.length > 0) return;

    const hum = context.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 60;
    const humGain = context.createGain();
    humGain.gain.value = 0.28;
    hum.connect(humGain).connect(ambienceGain);
    hum.start();

    const harmonic = context.createOscillator();
    harmonic.type = 'sine';
    harmonic.frequency.value = 120;
    const harmonicGain = context.createGain();
    harmonicGain.gain.value = 0.08;
    harmonic.connect(harmonicGain).connect(ambienceGain);
    harmonic.start();

    const wind = context.createBufferSource();
    wind.buffer = this.createNoiseBuffer(3);
    wind.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windGain = context.createGain();
    windGain.gain.value = 0.32;
    wind.connect(windFilter).connect(windGain).connect(ambienceGain);
    wind.start();

    this.ambientSources = [hum, harmonic, wind];
  }

  playRelayClick(): void {
    const context = this.ensureContext();
    if (!context || !this.sfxGain) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(920, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(140, context.currentTime + 0.035);
    gain.gain.setValueAtTime(0.09, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.045);
    oscillator.connect(gain).connect(this.sfxGain);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start();
    oscillator.stop(context.currentTime + 0.05);
  }

  playStatic(durationSeconds = 0.3): void {
    const context = this.ensureContext();
    if (!context || !this.radioGain) return;
    const source = context.createBufferSource();
    source.buffer = this.createNoiseBuffer(Math.max(0.1, durationSeconds));
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.12, context.currentTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + durationSeconds);
    source.connect(filter).connect(gain).connect(this.radioGain);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start();
  }

  setReceiving(active: boolean): void {
    this.receiving = active;
    if (!this.context || !this.ambienceGain) return;
    this.ambienceGain.gain.cancelScheduledValues(this.context.currentTime);
    this.ambienceGain.gain.linearRampToValueAtTime(active ? 0.004 : 0.02, this.context.currentTime + 0.18);
  }

  speak(text: string, survivorId: SurvivorId, callbacks: SynthesisCallbacks = {}): void {
    this.cancelSpeech();
    const generation = this.playbackGeneration;
    let finished = false;
    const clearWatchdog = () => {
      if (this.speechWatchdog !== null) {
        window.clearTimeout(this.speechWatchdog);
        this.speechWatchdog = null;
      }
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
    this.speakTimer = window.setTimeout(() => {
      if (generation !== this.playbackGeneration) return;
      this.synthesis.speak(text, survivorId, {
        onStart: callbacks.onStart,
        onEnd: finish,
        onError: fail,
      });
      this.speechWatchdog = window.setTimeout(finish, speechWatchdogDurationMs(text));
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
    if (this.speakTimer !== null) {
      window.clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }
    if (this.speechWatchdog !== null) {
      window.clearTimeout(this.speechWatchdog);
      this.speechWatchdog = null;
    }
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
    this.updateFallbackVolume();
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
    if (!context || !this.radioGain || !this.radioFilter) return;
    this.radioAudibility = Math.max(0.03, Math.min(1, gain));
    this.radioOccluded = occluded;
    const now = context.currentTime;
    this.radioGain.gain.setTargetAtTime(this.radioAudibility, now, 0.08);
    this.radioFilter.frequency.setTargetAtTime(occluded ? 850 : 3400, now, 0.12);
    this.updateFallbackVolume();
  }

  playFootstep(surface: 'floor' | 'metal' = 'floor'): void {
    const context = this.ensureContext();
    if (!context || !this.footstepGain) return;
    const source = context.createBufferSource();
    source.buffer = this.createNoiseBuffer(0.09);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = surface === 'metal' ? 1800 : 520;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.11, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.09);
    source.connect(filter).connect(gain).connect(this.footstepGain);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start();
  }

  playEquipment(kind: 'breaker' | 'phone' | 'lamp' | 'cassette' | 'chair' | 'electrical'): void {
    const context = this.ensureContext();
    if (!context || !this.equipmentGain) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind === 'phone' || kind === 'chair' || kind === 'electrical' ? 'sawtooth' : 'square';
    const frequency = kind === 'breaker' ? 90 : kind === 'phone' ? 740 : kind === 'cassette' ? 220 : kind === 'chair' ? 62 : kind === 'electrical' ? 120 : 180;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(35, frequency * 0.45), context.currentTime + 0.12);
    gain.gain.setValueAtTime(kind === 'breaker' ? 0.16 : kind === 'chair' ? 0.1 : kind === 'electrical' ? 0.035 : 0.07, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + (kind === 'phone' ? 0.45 : kind === 'chair' ? 0.28 : kind === 'electrical' ? 0.7 : 0.16));
    oscillator.connect(gain).connect(this.equipmentGain);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start();
    oscillator.stop(context.currentTime + (kind === 'phone' ? 0.5 : kind === 'chair' ? 0.3 : kind === 'electrical' ? 0.72 : 0.18));
  }

  playHorrorPulse(): void {
    const context = this.ensureContext();
    if (!context || !this.horrorGain) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(54, context.currentTime);
    oscillator.frequency.linearRampToValueAtTime(31, context.currentTime + 1.4);
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.14, context.currentTime + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 1.5);
    oscillator.connect(gain).connect(this.horrorGain);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start();
    oscillator.stop(context.currentTime + 1.6);
  }

  playBreath(): void {
    const context = this.ensureContext();
    if (!context || !this.breathingGain) return;
    const source = context.createBufferSource();
    source.buffer = this.createNoiseBuffer(0.7);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 0.5;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.035, context.currentTime + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.7);
    source.connect(filter).connect(gain).connect(this.breathingGain);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start();
  }

  dispose(): void {
    this.cancelSpeech();
    for (const source of this.ambientSources) {
      try {
        source.stop();
      } catch {
        // Source may already be stopped during page teardown.
      }
    }
    this.ambientSources = [];
    this.master?.disconnect();
    this.ambienceGain?.disconnect();
    this.sfxGain?.disconnect();
    this.radioGain?.disconnect();
    this.radioFilter?.disconnect();
    this.radioPanner?.disconnect();
    this.equipmentGain?.disconnect();
    this.footstepGain?.disconnect();
    this.horrorGain?.disconnect();
    this.breathingGain?.disconnect();
    void this.context?.close();
    this.context = null;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
    if (this.context) return this.context;

    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(this.context.destination);
    this.sfxGain = this.context.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.master);
    this.ambienceGain = this.context.createGain();
    this.ambienceGain.gain.value = 0.02;
    this.ambienceGain.connect(this.master);
    this.radioGain = this.context.createGain();
    this.radioGain.gain.value = 1;
    this.radioFilter = this.context.createBiquadFilter();
    this.radioFilter.type = 'lowpass';
    this.radioFilter.frequency.value = 3400;
    this.radioPanner = this.context.createPanner();
    this.radioPanner.panningModel = 'HRTF';
    this.radioPanner.distanceModel = 'inverse';
    this.radioPanner.refDistance = 1;
    this.radioPanner.maxDistance = 30;
    this.radioPanner.rolloffFactor = 0.65;
    this.radioGain.connect(this.radioFilter).connect(this.radioPanner).connect(this.master);
    this.equipmentGain = this.context.createGain();
    this.equipmentGain.gain.value = 0.8;
    this.equipmentGain.connect(this.master);
    this.footstepGain = this.context.createGain();
    this.footstepGain.gain.value = 0.7;
    this.footstepGain.connect(this.master);
    this.horrorGain = this.context.createGain();
    this.horrorGain.gain.value = 0.7;
    this.horrorGain.connect(this.master);
    this.breathingGain = this.context.createGain();
    this.breathingGain.gain.value = 0.6;
    this.breathingGain.connect(this.master);
    return this.context;
  }

  private updateFallbackVolume(): void {
    const distance = Math.hypot(
      this.listenerPosition.x - this.radioPosition.x,
      this.listenerPosition.y - this.radioPosition.y,
      this.listenerPosition.z - this.radioPosition.z,
    );
    const distanceGain = Math.max(0.06, Math.min(1, 1 / (1 + distance * 0.28)));
    this.synthesis.setVolumeScale?.(distanceGain * this.radioAudibility * (this.radioOccluded ? 0.55 : 1));
  }

  private startNext(): void {
    this.advanceFailedSequences();
    if (this.active || this.queue.length === 0) return;
    if (!isNextSequenced(this.queue, this.nextSequence)) return;
    const context = this.context;
    const radioGain = this.radioGain;
    if (!context || !radioGain) return;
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
    source.connect(highpass).connect(lowpass).connect(shaper).connect(compressor).connect(voiceGain).connect(analyser).connect(radioGain);

    const staticSource = context.createBufferSource();
    staticSource.buffer = this.createNoiseBuffer(1);
    staticSource.loop = true;
    const staticFilter = context.createBiquadFilter();
    staticFilter.type = 'bandpass';
    staticFilter.frequency.value = 1800;
    staticFilter.Q.value = 0.7;
    const staticGain = context.createGain();
    staticGain.gain.value = profile.staticLevel;
    staticSource.connect(staticFilter).connect(staticGain).connect(radioGain);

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
