// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
});
