// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportAudioFallback } from '../api/audio.js';
import { usePushToTalk } from './usePushToTalk.js';

const mocks = vi.hoisted(() => ({
  serverInstances: [] as Array<{
    options: {
      sessionId?: () => string | null;
      onFallback?: () => void;
    };
    observedSessionId: string | null;
  }>,
}));

vi.mock('../api/audio.js', () => ({
  reportAudioFallback: vi.fn(async () => undefined),
}));

vi.mock('../speech/ServerSpeechRecognitionProvider.js', () => ({
  ServerSpeechRecognitionProvider: class {
    options: { sessionId?: () => string | null; onFallback?: () => void };
    observedSessionId: string | null = null;

    constructor(options: { sessionId?: () => string | null; onFallback?: () => void }) {
      this.options = options;
      mocks.serverInstances.push(this);
    }

    isSupported() { return true; }
    start() { this.observedSessionId = this.options.sessionId?.() ?? null; }
    stop() {}
    abort() {}
  },
}));

vi.mock('../speech/AdaptiveSpeechRecognitionProvider.js', () => ({
  AdaptiveSpeechRecognitionProvider: class {
    constructor(private readonly server: { start: () => void }) {}
    isSupported() { return true; }
    start() { this.server.start(); }
    stop() {}
    abort() {}
  },
}));

vi.mock('../speech/BrowserSpeechRecognitionProvider.js', () => ({
  BrowserSpeechRecognitionProvider: class {
    isSupported() { return false; }
    start() {}
    stop() {}
    abort() {}
  },
}));

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  mocks.serverInstances.length = 0;
  vi.clearAllMocks();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

describe('usePushToTalk session identity', () => {
  it('uses the current session id after power-on and restart', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let controller: ReturnType<typeof usePushToTalk> | null = null;

    function Harness({ sessionId }: { sessionId: () => string | null }) {
      controller = usePushToTalk({ onSubmit: async () => undefined, sessionId });
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness sessionId={() => null} />));
    act(() => root?.render(<Harness sessionId={() => 'session-2'} />));

    act(() => controller?.start());
    expect(mocks.serverInstances[0]?.observedSessionId).toBe('session-2');

    act(() => mocks.serverInstances[0]?.options.onFallback?.());
    expect(reportAudioFallback).toHaveBeenCalledWith('session-2', 'asr');
    await act(async () => undefined);
  });
});
