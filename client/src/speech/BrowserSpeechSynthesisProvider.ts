import type { SurvivorId } from '@dead-air/shared';
import { getVoiceProfile } from '../audio/voiceProfiles.js';
import type { SpeechSynthesisProvider, SynthesisCallbacks } from './types.js';

export class BrowserSpeechSynthesisProvider implements SpeechSynthesisProvider {
  private volumeScale = 1;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private activeBaseVolume = 1;
  private generation = 0;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  speak(text: string, survivorId: SurvivorId | string, callbacks: SynthesisCallbacks = {}): void {
    if (!this.isSupported()) {
      callbacks.onError?.('Speech synthesis is unavailable. Subtitles remain active.');
      callbacks.onEnd?.();
      return;
    }

    this.cancel();
    const generation = this.generation;
    const utterance = new SpeechSynthesisUtterance(text);
    this.activeUtterance = utterance;
    const isCurrent = () => generation === this.generation && this.activeUtterance === utterance;
    const profile = getVoiceProfile(survivorId as SurvivorId);
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((voice) => voice.name.includes(profile.voiceHint)) ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('en'));

    utterance.voice = preferredVoice ?? null;
    utterance.rate = profile.rate;
    utterance.pitch = profile.pitch;
    this.activeBaseVolume = profile.volume;
    utterance.volume = Math.max(0, Math.min(1, profile.volume * this.volumeScale));
    utterance.onstart = () => {
      if (isCurrent()) callbacks.onStart?.();
    };
    utterance.onend = () => {
      if (!isCurrent()) return;
      this.activeUtterance = null;
      callbacks.onEnd?.();
    };
    utterance.onerror = () => {
      if (!isCurrent()) return;
      this.activeUtterance = null;
      callbacks.onError?.('Radio voice playback failed. Subtitles remain active.');
      callbacks.onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  }

  cancel(): void {
    this.generation += 1;
    this.activeUtterance = null;
    if (this.isSupported()) window.speechSynthesis.cancel();
  }

  setVolumeScale(scale: number): void {
    this.volumeScale = Math.max(0, Math.min(1, scale));
    if (this.activeUtterance) {
      this.activeUtterance.volume = Math.max(0, Math.min(1, this.activeBaseVolume * this.volumeScale));
    }
  }
}
