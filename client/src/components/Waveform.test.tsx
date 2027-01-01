// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Waveform } from './Waveform.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('Waveform microphone cleanup', () => {
  it('stops a delayed microphone stream if the component unmounts first', async () => {
    let resolvePermission: ((stream: MediaStream) => void) | undefined;
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] } as unknown as MediaStream;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn(() => new Promise<MediaStream>((resolve) => { resolvePermission = resolve; })),
      },
    });
    const audioContext = vi.fn();
    vi.stubGlobal('AudioContext', audioContext);
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);

    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(<Waveform active />));
    await act(async () => root.unmount());
    await act(async () => {
      resolvePermission?.(stream);
      await Promise.resolve();
    });

    expect(stop).toHaveBeenCalledTimes(1);
    expect(audioContext).not.toHaveBeenCalled();
  });
});
