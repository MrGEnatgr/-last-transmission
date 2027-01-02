import type { AudioDiagnostics } from '@dead-air/shared';
import { getAudioDiagnostics } from '../api/audio.js';
import type { RecognitionCallbacks, SpeechRecognitionProvider } from './types.js';

export class AdaptiveSpeechRecognitionProvider implements SpeechRecognitionProvider {
  private active: SpeechRecognitionProvider | null = null;
  private diagnosticsPromise: Promise<AudioDiagnostics | null> | null = null;
  private starting: Promise<void> | null = null;
  private generation = 0;
  private serverDisabledUntil = 0;

  constructor(
    private readonly server: SpeechRecognitionProvider,
    private readonly browser: SpeechRecognitionProvider,
  ) {}

  isSupported(): boolean {
    return this.server.isSupported() || this.browser.isSupported();
  }

  start(callbacks: RecognitionCallbacks): void {
    this.abort();
    const generation = this.generation;
    this.starting = this.select().then((provider) => {
      if (generation !== this.generation) return;
      if (!provider) {
        callbacks.onError('Speech recognition is unavailable. Use the text transmission field.');
        return;
      }
      this.active = provider;
      const wrappedCallbacks: RecognitionCallbacks = provider === this.server
        ? {
            ...callbacks,
            onError: (message) => {
              this.serverDisabledUntil = Date.now() + 60_000;
              this.diagnosticsPromise = null;
              callbacks.onError(message);
            },
          }
        : callbacks;
      provider.start(wrappedCallbacks);
    }).finally(() => {
      if (generation === this.generation) this.starting = null;
    });
  }

  whenIdle(): Promise<void> {
    return this.starting ?? Promise.resolve();
  }

  stop(): void {
    const generation = this.generation;
    if (this.starting) {
      void this.starting.then(() => {
        if (generation === this.generation) this.active?.stop();
      });
    } else if (generation === this.generation) {
      this.active?.stop();
    }
  }

  abort(): void {
    this.generation += 1;
    this.starting = null;
    this.active?.abort();
    this.active = null;
  }

  private async select(): Promise<SpeechRecognitionProvider | null> {
    if (Date.now() < this.serverDisabledUntil) {
      return this.browser.isSupported() ? this.browser : null;
    }
    this.diagnosticsPromise ??= getAudioDiagnostics()
      .then((diagnostics) => diagnostics)
      .catch(() => null);
    const diagnostics = await this.diagnosticsPromise;
    if (diagnostics?.mode === 'stepaudio' && diagnostics.capabilities.asr && this.server.isSupported()) {
      return this.server;
    }
    if (this.browser.isSupported()) return this.browser;
    return this.server.isSupported() ? this.server : null;
  }
}
