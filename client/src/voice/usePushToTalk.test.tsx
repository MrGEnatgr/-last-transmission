// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdaptiveSpeechRecognitionProvider } from '../speech/AdaptiveSpeechRecognitionProvider.js';
import type { RecognitionCallbacks, SpeechRecognitionProvider } from '../speech/types.js';
import { usePushToTalk } from './usePushToTalk.js';

class FakeRecognition implements SpeechRecognitionProvider {
  starts = 0;
  stops = 0;
  aborts = 0;
  callbacks: RecognitionCallbacks | null = null;
  isSupported() { return true; }
  start(callbacks: RecognitionCallbacks) { this.starts += 1; this.callbacks = callbacks; }
  stop() { this.stops += 1; }
  abort() { this.aborts += 1; }
}

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

describe('usePushToTalk lifecycle', () => {
  it('does not abort recognition when START causes a render', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const recognition = new FakeRecognition();
    const onSubmit = vi.fn(async () => undefined);
    let controller: ReturnType<typeof usePushToTalk> | null = null;

    function Harness() {
      controller = usePushToTalk({ onSubmit, recognitionProvider: recognition });
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    act(() => controller?.start());
    expect(recognition.starts).toBe(1);
    expect(recognition.aborts).toBe(0);

    act(() => {
      controller?.stop();
    });
    act(() => recognition.callbacks?.onTranscript('Go to the generator.', true));
    await act(async () => undefined);
    expect(recognition.stops).toBe(1);
    expect(onSubmit).toHaveBeenCalledWith('Go to the generator.');
  });

  it('preserves the first transcript when recognition initializes after release timeout', async () => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let initialize: () => void = () => undefined;
    const initialization = new Promise<void>((resolve) => { initialize = resolve; });
    class DelayedRecognition extends FakeRecognition {
      whenIdle() { return initialization; }
      stop() {
        this.stops += 1;
        this.callbacks?.onTranscript('Go to the generator.', true);
        this.callbacks?.onEnd();
      }
    }
    const recognition = new DelayedRecognition();
    const onSubmit = vi.fn(async () => undefined);
    let controller: ReturnType<typeof usePushToTalk> | null = null;

    function Harness() {
      controller = usePushToTalk({ onSubmit, recognitionProvider: recognition });
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    act(() => controller?.start());
    act(() => controller?.stop());
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(controller).toMatchObject({ error: null });
    expect(recognition.stops).toBe(0);

    await act(async () => {
      initialize();
      await Promise.resolve();
    });
    expect(recognition.stops).toBe(1);
    expect(onSubmit).toHaveBeenCalledWith('Go to the generator.');
  });

  it('preserves the first transcript through delayed adaptive diagnostics', async () => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let resolveDiagnostics: (response: Response) => void = () => undefined;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { resolveDiagnostics = resolve; })));
    class SpeakingRecognition extends FakeRecognition {
      stop() {
        this.stops += 1;
        this.callbacks?.onTranscript('Go to the generator.', true);
        this.callbacks?.onEnd();
      }
    }
    const server = new FakeRecognition();
    const browser = new SpeakingRecognition();
    const recognition = new AdaptiveSpeechRecognitionProvider(server, browser);
    const onSubmit = vi.fn(async () => undefined);
    let controller: ReturnType<typeof usePushToTalk> | null = null;

    function Harness() {
      controller = usePushToTalk({ onSubmit, recognitionProvider: recognition });
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    act(() => controller?.start());
    act(() => controller?.stop());
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(controller).toMatchObject({ error: null });
    expect(browser.starts).toBe(0);

    await act(async () => {
      resolveDiagnostics(new Response(JSON.stringify({ mode: 'mock', capabilities: { asr: false } })));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(server.starts).toBe(0);
    expect(browser.starts).toBe(1);
    expect(browser.stops).toBe(1);
    expect(onSubmit).toHaveBeenCalledWith('Go to the generator.');
  });

  it('cancels cleanly when delayed recognition ends without speech', async () => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    let initialize: () => void = () => undefined;
    const initialization = new Promise<void>((resolve) => { initialize = resolve; });
    class DelayedRecognition extends FakeRecognition {
      whenIdle() { return initialization; }
      stop() {
        this.stops += 1;
        this.callbacks?.onEnd();
      }
    }
    const recognition = new DelayedRecognition();
    const onSubmit = vi.fn(async () => undefined);
    let controller: ReturnType<typeof usePushToTalk> | null = null;

    function Harness() {
      controller = usePushToTalk({ onSubmit, recognitionProvider: recognition });
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    act(() => controller?.start());
    act(() => controller?.stop());
    await act(async () => {
      initialize();
      await Promise.resolve();
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(controller).toMatchObject({
      phase: 'idle',
      error: 'No speech detected. Type a transmission instead.',
    });
  });

  it('aborts recognition when initialization never settles', async () => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    class StalledRecognition extends FakeRecognition {
      whenIdle() { return new Promise<void>(() => undefined); }
    }
    const recognition = new StalledRecognition();
    const onSubmit = vi.fn(async () => undefined);
    let controller: ReturnType<typeof usePushToTalk> | null = null;

    function Harness() {
      controller = usePushToTalk({ onSubmit, recognitionProvider: recognition });
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    act(() => controller?.start());
    act(() => controller?.stop());
    await act(async () => { await vi.advanceTimersByTimeAsync(10_001); });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(controller).toMatchObject({
      phase: 'idle',
      error: 'No speech detected. Type a transmission instead.',
    });
    expect(recognition.aborts).toBe(1);
    expect(recognition.stops).toBe(0);
  });
});
