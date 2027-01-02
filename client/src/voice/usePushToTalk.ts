import { useCallback, useEffect, useReducer, useRef } from 'react';
import { BrowserSpeechRecognitionProvider } from '../speech/BrowserSpeechRecognitionProvider';
import { AdaptiveSpeechRecognitionProvider } from '../speech/AdaptiveSpeechRecognitionProvider';
import { ServerSpeechRecognitionProvider } from '../speech/ServerSpeechRecognitionProvider';
import type { SpeechRecognitionProvider } from '../speech/types';
import { reportAudioFallback } from '../api/audio.js';
import { createRecognitionSubmission } from './recognitionSubmission.js';
import type { RecognitionSubmissionController } from './recognitionSubmission.js';
import { initialPttState, pttReducer } from './ptt.js';

interface UsePushToTalkOptions {
  onSubmit: (transcript: string) => Promise<void>;
  disabled?: boolean;
  recognitionProvider?: SpeechRecognitionProvider;
  sessionId?: () => string | null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement &&
    Boolean(target.closest('input, textarea, select, button, [contenteditable="true"]'));
}

export function usePushToTalk(options: UsePushToTalkOptions) {
  const [state, dispatch] = useReducer(pttReducer, initialPttState);
  const sessionIdRef = useRef(options.sessionId);
  sessionIdRef.current = options.sessionId;
  const recognition = useRef<SpeechRecognitionProvider>(
    options.recognitionProvider ?? new AdaptiveSpeechRecognitionProvider(
      new ServerSpeechRecognitionProvider({
        sessionId: () => sessionIdRef.current?.() ?? null,
        onFallback: () => {
          const sessionId = sessionIdRef.current?.();
          if (sessionId) void reportAudioFallback(sessionId, 'asr').catch(() => undefined);
        },
      }),
      new BrowserSpeechRecognitionProvider(),
    ),
  );
  const submission = useRef<RecognitionSubmissionController | null>(null);
  const recording = useRef(false);
  const submitting = useRef(false);
  const startRef = useRef<() => void>(() => undefined);
  const stopRef = useRef<() => void>(() => undefined);

  const submit = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      dispatch({ type: 'FAIL', message: 'No speech detected. Type a transmission instead.' });
      return;
    }
    if (submitting.current) return;
    submitting.current = true;
    dispatch({ type: 'RECEIVE' });
    try {
      await options.onSubmit(trimmed);
      dispatch({ type: 'COMPLETE' });
    } catch (error) {
      dispatch({ type: 'FAIL', message: error instanceof Error ? error.message : 'Transmission failed.' });
    } finally {
      submitting.current = false;
    }
  }, [options.onSubmit]);

  const start = useCallback(() => {
    if (options.disabled || recording.current || submitting.current || state.phase === 'receiving') return;
    if (!recognition.current.isSupported()) {
      dispatch({ type: 'FAIL', message: 'Speech recognition is unavailable. Use the text transmission field.' });
      return;
    }

    recording.current = true;
    dispatch({ type: 'START' });
    submission.current = createRecognitionSubmission({
      onSubmit: (text) => {
        void submit(text);
      },
      onEmpty: () => {
        recording.current = false;
        recognition.current.abort();
        dispatch({ type: 'FAIL', message: 'No speech detected. Type a transmission instead.' });
      },
    });
    recognition.current.start({
      onTranscript: (text, isFinal) => {
        submission.current?.update(text, isFinal);
        dispatch({ type: 'UPDATE_TRANSCRIPT', transcript: text });
      },
      onError: (message) => {
        submission.current?.abort();
        recording.current = false;
        dispatch({ type: 'FAIL', message });
      },
      onEnd: () => submission.current?.end(),
    });
  }, [options.disabled, state.phase]);

  const stop = useCallback(() => {
    if (!recording.current) return;
    recording.current = false;
    const currentRecognition = recognition.current;
    const currentSubmission = submission.current;
    if (currentRecognition.whenIdle) {
      currentSubmission?.stop(async () => {
        try {
          await currentRecognition.whenIdle?.();
        } finally {
          if (currentSubmission === submission.current) currentRecognition.stop();
        }
      });
    } else {
      currentRecognition.stop();
      currentSubmission?.stop();
    }
  }, [submit]);

  startRef.current = start;
  stopRef.current = stop;

  const submitText = useCallback((text: string) => {
    if (options.disabled || submitting.current) return;
    void submit(text);
  }, [options.disabled, submit]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isEditableTarget(event.target)) return;
      event.preventDefault();
      if (!event.repeat) startRef.current();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || isEditableTarget(event.target)) return;
      event.preventDefault();
      stopRef.current();
    };
    const onBlur = () => stopRef.current();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      submission.current?.abort();
      recognition.current.abort();
    };
  }, []);

  return {
    ...state,
    start,
    stop,
    submitText,
    reset: () => {
      recording.current = false;
      submission.current?.abort();
      recognition.current.abort();
      dispatch({ type: 'COMPLETE' });
    },
    resetError: () => dispatch({ type: 'RESET_ERROR' }),
  };
}
