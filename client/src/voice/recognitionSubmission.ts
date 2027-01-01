export interface RecognitionSubmissionController {
  update(transcript: string, isFinal: boolean): void;
  stop(): void;
  end(): void;
  abort(): void;
}

interface RecognitionSubmissionOptions {
  onSubmit: (transcript: string) => void;
  onEmpty: () => void;
  timeoutMs?: number;
  setTimeoutImpl?: typeof setTimeout;
  clearTimeoutImpl?: typeof clearTimeout;
}

export function createRecognitionSubmission(
  options: RecognitionSubmissionOptions,
): RecognitionSubmissionController {
  const timeoutMs = options.timeoutMs ?? 1500;
  const setTimeoutImpl = options.setTimeoutImpl ?? setTimeout;
  const clearTimeoutImpl = options.clearTimeoutImpl ?? clearTimeout;
  let transcript = '';
  let stopping = false;
  let finalized = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer === null) return;
    clearTimeoutImpl(timer);
    timer = null;
  };

  const finish = () => {
    if (finalized) return;
    finalized = true;
    clearTimer();
    const value = transcript.trim();
    if (value) options.onSubmit(value);
    else options.onEmpty();
  };

  return {
    update(value, isFinal) {
      if (finalized) return;
      transcript = value;
      if (stopping && isFinal) finish();
    },
    stop() {
      if (stopping || finalized) return;
      stopping = true;
      timer = setTimeoutImpl(finish, timeoutMs);
    },
    end() {
      if (stopping) finish();
    },
    abort() {
      clearTimer();
      stopping = false;
      finalized = true;
    },
  };
}
