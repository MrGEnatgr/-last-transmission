import type { AudioResult } from './types.js';

interface CacheEntry {
  result: AudioResult;
  touchedAt: number;
}

export class FixedAudioCache {
  private readonly entries = new Map<string, CacheEntry>();
  private sequence = 0;

  constructor(private readonly maxEntries: number) {}

  get(key: string): AudioResult | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    entry.touchedAt = ++this.sequence;
    return entry.result;
  }

  set(key: string, result: AudioResult): void {
    if (this.maxEntries <= 0) return;
    this.entries.set(key, { result, touchedAt: ++this.sequence });
    while (this.entries.size > this.maxEntries) {
      let oldestKey: string | null = null;
      let oldestTouch = Number.POSITIVE_INFINITY;
      for (const [candidateKey, candidate] of this.entries) {
        if (candidate.touchedAt < oldestTouch) {
          oldestTouch = candidate.touchedAt;
          oldestKey = candidateKey;
        }
      }
      if (!oldestKey) break;
      this.entries.delete(oldestKey);
    }
  }

  snapshot(): { entries: number; maxEntries: number } {
    return { entries: this.entries.size, maxEntries: this.maxEntries };
  }
}
