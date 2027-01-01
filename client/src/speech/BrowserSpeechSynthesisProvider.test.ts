// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserSpeechSynthesisProvider } from './BrowserSpeechSynthesisProvider.js';

class FakeUtterance {
  text: string;
  voice: SpeechSynthesisVoice | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('BrowserSpeechSynthesisProvider', () => {
  it('ignores callbacks from canceled utterances after newer playback starts', () => {
    const utterances: FakeUtterance[] = [];
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      getVoices: () => [],
      speak: (utterance: FakeUtterance) => utterances.push(utterance),
    });
    const provider = new BrowserSpeechSynthesisProvider();
    const firstEnd = vi.fn();
    const secondEnd = vi.fn();

    provider.speak('First line.', 'mercer', { onEnd: firstEnd });
    provider.speak('Second line.', 'mercer', { onEnd: secondEnd });
    utterances[0].onend?.();
    utterances[1].onend?.();

    expect(firstEnd).not.toHaveBeenCalled();
    expect(secondEnd).toHaveBeenCalledTimes(1);
  });

  it('does not complete canceled playback when a late error arrives', () => {
    const utterances: FakeUtterance[] = [];
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      getVoices: () => [],
      speak: (utterance: FakeUtterance) => utterances.push(utterance),
    });
    const provider = new BrowserSpeechSynthesisProvider();
    const onEnd = vi.fn();
    const onError = vi.fn();

    provider.speak('Canceled line.', 'mercer', { onEnd, onError });
    provider.cancel();
    utterances[0].onerror?.();

    expect(onEnd).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
});
