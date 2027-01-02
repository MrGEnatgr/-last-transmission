export interface RecognitionSubmissionController {
  update(transcript: string, isFinal: boolean): void;
  stop(waitForInitialization?: () => Promise<void>): void;
  end(): void;
  abort(): void;
}

interface RecognitionSubmissionOptions {
  onSubmit: (transcript: string) => void;
  onEmpty: () => void;
  timeoutMs?: number;
  initializationTimeoutMs?: number;
  setTimeoutImpl?: typeof setTimeout;
  clearTimeoutImpl?: typeof clearTimeout;
}

export function createRecognitionSubmission(
  options: RecognitionSubmissionOptions,
): RecognitionSubmissionController {
  const timeoutMs = options.timeoutMs ?? 1500;
  const initializationTimeoutMs = options.initializationTimeoutMs ?? 10_000;
  const setTimeoutImpl = options.setTimeoutImpl ?? setTimeout;
  const clearTimeoutImpl = options.clearTimeoutImpl ?? clearTimeout;
  let transcript = '';
  let stopping = false;
  let initialized = true;
  let ended = false;
  let finalized = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let initializationTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer === null) return;
    clearTimeoutImpl(timer);
    timer = null;
  };

  const clearInitializationTimer = () => {
    if (initializationTimer === null) return;
    clearTimeoutImpl(initializationTimer);
    initializationTimer = null;
  };

  const finish = () => {
    if (finalized) return;
    finalized = true;
    clearTimer();
    clearInitializationTimer();
    const value = transcript.trim();
    if (value) options.onSubmit(value);
    else options.onEmpty();
  };

  const startFinalization = () => {
    if (finalized || !initialized) return;
    if (ended) finish();
    else if (timer === null) timer = setTimeoutImpl(finish, timeoutMs);
  };

  return {
    update(value, isFinal) {
      if (finalized) return;
      transcript = value;
      if (stopping && initialized && isFinal) finish();
    },
    stop(waitForInitialization) {
      if (stopping || finalized) return;
      stopping = true;
      if (!waitForInitialization) {
        startFinalization();
        return;
      }
      initialized = false;
      initializationTimer = setTimeoutImpl(finish, initializationTimeoutMs);
      void Promise.resolve().then(waitForInitialization).then(() => {
        if (finalized) return;
        initialized = true;
        clearInitializationTimer();
        startFinalization();
      }, () => {
        if (finalized) return;
        initialized = true;
        clearInitializationTimer();
        startFinalization();
      });
    },
    end() {
      ended = true;
      if (stopping) startFinalization();
    },
    abort() {
      clearTimer();
      clearInitializationTimer();
      stopping = false;
      initialized = true;
      ended = false;
      finalized = true;
    },
  };
}
