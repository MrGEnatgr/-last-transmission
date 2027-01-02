import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActionResult, AudioDiagnostics, ChannelId, PublicGameState, PublicTransmission, SurvivorId } from '@dead-air/shared';
import { applyRelayEvent, createSession, getSession, restartSession, transmit, transmitEntity } from '../api/client.js';
import { getAudioDiagnostics, reportAudioFallback, synthesizeAudio } from '../api/audio.js';
import { RadioAudio } from '../audio/RadioAudio.js';
import { OperationTracker } from './operationTracker.js';

interface SpeechOperation {
  generation: number;
  signal: AbortSignal;
}

interface PendingSpeech {
  text: string;
  survivorId: SurvivorId;
  options: { cacheKey?: string };
  operation?: SpeechOperation;
}

export function useGameSession() {
  const [state, setState] = useState<PublicGameState | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<ChannelId>('02');
  const [poweredOn, setPoweredOn] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastActionResult, setLastActionResult] = useState<ActionResult | null>(null);
  const [audioDiagnostics, setAudioDiagnostics] = useState<AudioDiagnostics | null>(null);
  const [responseFallback, setResponseFallback] = useState(false);
  const [playbackSource, setPlaybackSource] = useState<'stepaudio' | 'browser' | 'pending'>('pending');
  const audio = useRef<RadioAudio | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const audioDiagnosticsRef = useRef<AudioDiagnostics | null>(null);
  const operations = useRef(new OperationTracker());
  const speechGenerationRef = useRef(0);
  const speechAbortRef = useRef<AbortController | null>(null);
  const speechSuspendedRef = useRef(false);
  const pendingSpeechRef = useRef<PendingSpeech | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);
  const stateRevisionRef = useRef(0);

  const getAudio = useCallback(() => {
    if (!audio.current) audio.current = new RadioAudio();
    return audio.current;
  }, []);

  const cancelSpeech = useCallback(() => {
    speechGenerationRef.current += 1;
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    pendingSpeechRef.current = null;
    getAudio().cancelSpeech();
    setReceiving(false);
  }, [getAudio]);

  const suspendSpeech = useCallback(() => {
    speechSuspendedRef.current = true;
    cancelSpeech();
  }, [cancelSpeech]);

  const invalidateOperation = useCallback(() => {
    operations.current.cancel();
    cancelSpeech();
  }, [cancelSpeech]);

  const speak = useCallback((
    text: string,
    survivorId: SurvivorId,
    options: { cacheKey?: string } = {},
    operation?: SpeechOperation,
  ) => {
    const radio = getAudio();
    if (operation && !operations.current.isCurrent(operation.generation)) return;
    if (speechSuspendedRef.current) {
      pendingSpeechRef.current = { text, survivorId, options, operation };
      setReceiving(false);
      return;
    }
    const generation = ++speechGenerationRef.current;
    speechAbortRef.current?.abort();
    const controller = new AbortController();
    speechAbortRef.current = controller;
    const isCurrent = () => generation === speechGenerationRef.current &&
      !controller.signal.aborted &&
      (!operation || (operations.current.isCurrent(operation.generation) && !operation.signal.aborted));
    setReceiving(true);
    const finish = () => {
      if (!isCurrent()) return;
      setReceiving(false);
      if (speechAbortRef.current === controller) speechAbortRef.current = null;
    };
    let fallbackStarted = false;
    const fallback = (report = false) => {
      if (!isCurrent() || fallbackStarted) return;
      fallbackStarted = true;
      setPlaybackSource('browser');
      if (report && sessionIdRef.current) {
        void reportAudioFallback(sessionIdRef.current, 'tts').catch(() => undefined);
      }
      radio.speak(text, survivorId, {
        onEnd: finish,
        onError: finish,
      });
    };
    const diagnostics = audioDiagnosticsRef.current;
    const sessionId = sessionIdRef.current;
    if (sessionId && diagnostics?.mode === 'stepaudio' && diagnostics.capabilities.tts) {
      const signal = operation ? AbortSignal.any([controller.signal, operation.signal]) : controller.signal;
      void synthesizeAudio({
        text,
        survivorId,
        cacheKey: options.cacheKey,
        sessionId,
      }, signal)
        .then((result) => {
          if (!isCurrent()) return;
          setPlaybackSource('stepaudio');
          radio.playAudioBuffer(result.audio, survivorId, {
            onEnd: finish,
            onError: () => fallback(true),
          });
        })
        .catch(() => fallback(true));
    } else {
      fallback();
    }
  }, [getAudio]);

  const resumeSpeech = useCallback(() => {
    if (!speechSuspendedRef.current) return;
    speechSuspendedRef.current = false;
    const pending = pendingSpeechRef.current;
    pendingSpeechRef.current = null;
    if (pending?.operation && !operations.current.isCurrent(pending.operation.generation)) return;
    if (pending) speak(pending.text, pending.survivorId, pending.options, pending.operation);
  }, [speak]);

  const playOpening = useCallback((nextState: PublicGameState) => {
    const opening = [...nextState.log]
      .reverse()
      .find((entry) => entry.speaker === 'survivor' && entry.survivorId === 'mercer');
    if (opening) speak(opening.text, 'mercer', { cacheKey: 'opening-mercer' });
  }, [speak]);

  const powerOn = useCallback(async (options: { relayEncounter?: boolean } = {}) => {
    if (poweredOn || busy) return;
    setBusy(true);
    setError(null);
    try {
      const radio = getAudio();
      await radio.unlock();
      radio.startAmbience();
      const demoMode = import.meta.env.DEV && new URLSearchParams(window.location.search).get('demo') === '1';
      const params = new URLSearchParams(window.location.search);
      const requestedSpeed = Number(params.get('speed'));
      const requestedRescue = Number(params.get('rescue'));
      const [nextState, diagnostics] = await Promise.all([
        createSession({
          relayEncounter: options.relayEncounter ?? false,
          ...(demoMode ? {
            demoMode: true,
            ...(Number.isFinite(requestedSpeed) && requestedSpeed >= 1 && requestedSpeed <= 20
              ? { simulationSpeed: requestedSpeed }
              : {}),
            ...(Number.isInteger(requestedRescue) && requestedRescue >= 30 && requestedRescue <= 720
              ? { rescueSeconds: requestedRescue }
              : {}),
          } : {}),
        }),
        getAudioDiagnostics().catch(() => null),
      ]);
      audioDiagnosticsRef.current = diagnostics;
      setAudioDiagnostics(diagnostics);
      sessionIdRef.current = nextState.sessionId;
      stateRevisionRef.current += 1;
      setState(nextState);
      setLastActionResult(null);
      setPoweredOn(true);
      setSelectedChannel('02');
      playOpening(nextState);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not initialize the workstation.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [busy, getAudio, playOpening, poweredOn]);

  const send = useCallback(async (transcript: string, channelOverride?: ChannelId): Promise<{ applied: boolean; channelId: ChannelId }> => {
    const fallbackResult = { applied: false, channelId: channelOverride ?? selectedChannel };
    if (!state || !transcript.trim() || busy) return fallbackResult;
    const channelId = channelOverride ?? selectedChannel;
    const operation = operations.current.begin();
    const isCurrent = () => operations.current.isCurrent(operation.generation) && !operation.signal.aborted;
    setBusy(true);
    setError(null);
    try {
      getAudio().playRelayClick();
      if (channelId === '05') {
        const result = await transmitEntity(state.sessionId, { transcript }, operation.signal);
        if (!isCurrent() || sessionIdRef.current !== state.sessionId) return { applied: false, channelId };
        stateRevisionRef.current += 1;
        setResponseFallback(result.fallback);
        setState(result.state);
        setLastActionResult(null);
        speak(result.response.dialogue, 'vale', {}, operation);
        return { applied: true, channelId };
      }
      const result = await transmit(state.sessionId, {
        channelId,
        transcript,
      }, operation.signal);
      if (!isCurrent() || sessionIdRef.current !== state.sessionId) return { applied: false, channelId };
      stateRevisionRef.current += 1;
      setResponseFallback(false);
      sessionIdRef.current = result.state.sessionId;
      setState(result.state);
      setLastActionResult(result.actionResult);
      if (result.response) {
        const survivorId = Object.values(result.state.survivors).find(
          (survivor) => survivor.channelId === channelId,
        )?.id;
        if (survivorId) speak(result.response.dialogue, survivorId, {}, operation);
      }
      return { applied: true, channelId };
    } catch (cause) {
      if (!isCurrent()) return fallbackResult;
      setError(cause instanceof Error ? cause.message : 'Transmission failed.');
      throw cause;
    } finally {
      setBusy(false);
    }
  }, [busy, getAudio, selectedChannel, speak, state]);

  const restart = useCallback(async () => {
    if (!state || busy) return false;
    pollAbortRef.current?.abort();
    invalidateOperation();
    setBusy(true);
    setError(null);
    try {
      const nextState = await restartSession(state.sessionId);
      sessionIdRef.current = nextState.sessionId;
      stateRevisionRef.current += 1;
      setState(nextState);
      setLastActionResult(null);
      setSelectedChannel('02');
      playOpening(nextState);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Restart failed.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [busy, getAudio, invalidateOperation, playOpening, state]);

  const selectChannel = useCallback((channelId: ChannelId) => {
    invalidateOperation();
    getAudio().playRelayClick();
    setSelectedChannel(channelId);
    setLastActionResult(null);
  }, [getAudio, invalidateOperation]);

  const restoreRelayPower = useCallback(async (signal?: AbortSignal) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return false;
    const nextState = await applyRelayEvent(sessionId, { type: 'power_restored' }, signal);
    if (sessionIdRef.current !== sessionId) return false;
    stateRevisionRef.current += 1;
    setState(nextState);
    return true;
  }, []);

  useEffect(() => {
    const sessionId = state?.sessionId;
    if (!sessionId || state.ending) return;
    const controller = new AbortController();
    pollAbortRef.current = controller;
    const revisionAtStart = stateRevisionRef.current;

    const interval = window.setInterval(() => {
      void getSession(sessionId, controller.signal)
        .then((nextState) => {
          if (sessionIdRef.current === sessionId && revisionAtStart === stateRevisionRef.current) {
            setState((current) => current && nextState.elapsedSeconds >= current.elapsedSeconds ? nextState : current);
          }
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          if (sessionIdRef.current === sessionId) {
            setError(cause instanceof Error ? cause.message : 'Telemetry update failed.');
          }
        });
    }, 750);
    return () => {
      window.clearInterval(interval);
      controller.abort();
      if (pollAbortRef.current === controller) pollAbortRef.current = null;
    };
  }, [state?.sessionId, state?.ending]);

  useEffect(() => () => {
    pollAbortRef.current?.abort();
    operations.current.cancel();
    speechGenerationRef.current += 1;
    speechAbortRef.current?.abort();
    audio.current?.dispose();
  }, []);

  const latestTransmission = state?.log
    .filter((entry) => entry.speaker !== 'system')
    .at(-1) ?? null;

  return {
    state,
    selectedChannel,
    poweredOn,
    receiving,
    busy,
    error,
    audioDiagnostics,
    responseFallback,
    playbackSource,
    lastActionResult,
    latestTransmission: latestTransmission as PublicTransmission | null,
    powerOn,
    send,
    restart,
    selectChannel,
    cancelSpeech,
    suspendSpeech,
    resumeSpeech,
    restoreRelayPower,
    getRadioAudio: getAudio,
    clearError: () => setError(null),
  };
}
