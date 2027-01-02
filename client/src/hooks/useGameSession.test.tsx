// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AiResponse, EntityTransmissionResult, PublicGameState, PublicTransmissionResult } from '@dead-air/shared';
import { createInitialState, toPublicGameState } from '@dead-air/shared';
import { useGameSession } from './useGameSession.js';

const mocks = vi.hoisted(() => ({
  createSession: vi.fn(),
  getSession: vi.fn(),
  restartSession: vi.fn(),
  applyRelayEvent: vi.fn(),
  transmit: vi.fn(),
  transmitEntity: vi.fn(),
  getAudioDiagnostics: vi.fn(),
  reportAudioFallback: vi.fn(),
  synthesizeAudio: vi.fn(),
  radio: {
    unlock: vi.fn(async () => undefined),
    startAmbience: vi.fn(),
    speak: vi.fn(),
    cancelSpeech: vi.fn(),
    playRelayClick: vi.fn(),
    playAudioBuffer: vi.fn(),
    dispose: vi.fn(),
  },
}));

vi.mock('../api/client.js', () => ({
  createSession: mocks.createSession,
  getSession: mocks.getSession,
  restartSession: mocks.restartSession,
  applyRelayEvent: mocks.applyRelayEvent,
  transmit: mocks.transmit,
  transmitEntity: mocks.transmitEntity,
}));

vi.mock('../api/audio.js', () => ({
  getAudioDiagnostics: mocks.getAudioDiagnostics,
  reportAudioFallback: mocks.reportAudioFallback,
  synthesizeAudio: mocks.synthesizeAudio,
}));

vi.mock('../audio/RadioAudio.js', () => ({
  RadioAudio: class {
    unlock = mocks.radio.unlock;
    startAmbience = mocks.radio.startAmbience;
    speak = mocks.radio.speak;
    cancelSpeech = mocks.radio.cancelSpeech;
    playRelayClick = mocks.radio.playRelayClick;
    playAudioBuffer = mocks.radio.playAudioBuffer;
    dispose = mocks.radio.dispose;
  },
}));

const provider = { mode: 'mock' as const, model: null, label: 'MOCK ADAPTER — NOT STEP 5' };
const baseState = toPublicGameState(createInitialState('11111111-1111-4111-8111-111111111111', provider));
const openingState: PublicGameState = {
  ...baseState,
  log: [{
    id: 'opening',
    channelId: '02',
    speaker: 'survivor',
    survivorId: 'mercer',
    text: 'Relay 04, do you copy?',
    timestamp: 0,
  }],
};

let root: ReturnType<typeof createRoot> | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container?.remove();
  container = null;
  vi.clearAllMocks();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

describe('useGameSession speech cancellation', () => {
  it('cancels speech without aborting an in-flight transmission', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mocks.createSession.mockResolvedValue(openingState);
    mocks.getSession.mockResolvedValue(openingState);
    mocks.getAudioDiagnostics.mockResolvedValue(null);

    let resolveTransmit: ((result: PublicTransmissionResult) => void) | null = null;
    const transmitCapture: { signal: AbortSignal | null } = { signal: null };
    mocks.transmit.mockImplementation((_sessionId, _input, signal: AbortSignal) => {
      transmitCapture.signal = signal;
      return new Promise<PublicTransmissionResult>((resolve) => {
        resolveTransmit = resolve;
      });
    });

    let session!: ReturnType<typeof useGameSession>;
    function Harness() {
      session = useGameSession();
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    await act(async () => {
      expect(await session?.powerOn()).toBe(true);
    });
    expect(session?.receiving).toBe(true);

    let sendPromise: ReturnType<typeof session.send> | null = null;
    await act(async () => {
      sendPromise = session?.send('I will stay on the radio.') ?? null;
      await Promise.resolve();
    });
    expect(transmitCapture.signal).not.toBeNull();

    act(() => session?.cancelSpeech());
    expect(transmitCapture.signal?.aborted).toBe(false);
    expect(session.receiving).toBe(false);

    const nextState = { ...openingState, elapsedSeconds: 1 };
    await act(async () => {
      resolveTransmit?.({
        state: nextState,
        response: null,
        actionResult: null,
        provider,
      });
      await sendPromise;
    });

    expect(session.state?.elapsedSeconds).toBe(1);
    expect(session.error).toBeNull();
  });

  it('defers response speech that arrives while suspended', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mocks.createSession.mockResolvedValue(openingState);
    mocks.getSession.mockResolvedValue(openingState);
    mocks.getAudioDiagnostics.mockResolvedValue(null);

    let resolveTransmit: ((result: PublicTransmissionResult) => void) | null = null;
    mocks.transmit.mockImplementation(() => new Promise<PublicTransmissionResult>((resolve) => {
      resolveTransmit = resolve;
    }));

    let session!: ReturnType<typeof useGameSession>;
    function Harness() {
      session = useGameSession();
      return null;
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    await act(async () => {
      expect(await session.powerOn()).toBe(true);
    });
    expect(mocks.radio.speak).toHaveBeenCalledTimes(1);

    let sendPromise: ReturnType<typeof session.send> | null = null;
    await act(async () => {
      sendPromise = session.send('I will stay on the radio.');
      await Promise.resolve();
    });
    act(() => session.suspendSpeech());

    const response: AiResponse = {
      dialogue: 'Copy that. I will keep the channel open.',
      emotion: 'calm',
      intent: 'follow',
      action: { type: 'wait', target: null },
      trustDelta: 0,
      stressDelta: 0,
      memory: 'The operator promised to remain available.',
    };
    await act(async () => {
      resolveTransmit?.({
        state: { ...openingState, elapsedSeconds: 1 },
        response,
        actionResult: null,
        provider,
      });
      await sendPromise;
    });

    expect(mocks.radio.speak).toHaveBeenCalledTimes(1);
    expect(session.receiving).toBe(false);

    act(() => session.resumeSpeech());
    expect(mocks.radio.speak).toHaveBeenCalledTimes(2);
    expect(mocks.radio.speak.mock.calls[1]?.[0]).toBe(response.dialogue);
    expect(session.receiving).toBe(true);
  });

  it('routes Channel 05 through the entity API and speaks with the Vale identity', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    mocks.createSession.mockResolvedValue(openingState);
    mocks.getSession.mockResolvedValue(openingState);
    mocks.getAudioDiagnostics.mockResolvedValue(null);
    const entityResult: Omit<EntityTransmissionResult, 'state'> & { state: PublicGameState } = {
      state: { ...openingState, elapsedSeconds: 1 },
      response: { dialogue: 'You are still there.', emotion: 'calm', intent: 'acknowledge', stage: 'contact' },
      provider,
      fallback: false,
    };
    mocks.transmitEntity.mockResolvedValue(entityResult);

    let session!: ReturnType<typeof useGameSession>;
    function Harness() {
      session = useGameSession();
      return null;
    }
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root?.render(<Harness />));

    await act(async () => {
      expect(await session.powerOn()).toBe(true);
    });
    act(() => session.selectChannel('05'));
    await act(async () => {
      await session.send('Who is this?');
    });

    expect(mocks.transmit).not.toHaveBeenCalled();
    expect(mocks.transmitEntity).toHaveBeenCalledWith(openingState.sessionId, { transcript: 'Who is this?' }, expect.any(AbortSignal));
    expect(mocks.radio.speak).toHaveBeenLastCalledWith('You are still there.', 'vale', expect.any(Object));
    expect(session.state?.elapsedSeconds).toBe(1);
  });
});
