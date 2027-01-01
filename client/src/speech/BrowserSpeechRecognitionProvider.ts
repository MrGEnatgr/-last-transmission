import type { RecognitionCallbacks, SpeechRecognitionProvider } from './types.js';

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface RecognitionErrorEvent {
  error: string;
}

interface BrowserRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => BrowserRecognition;

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const candidate = window as typeof window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

function errorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied. Use the text transmission field.';
    case 'no-speech':
      return 'No speech detected. Hold SPACE and try again, or type a transmission.';
    case 'audio-capture':
      return 'No microphone was found. Use the text transmission field.';
    case 'network':
      return 'Speech recognition network unavailable. Use the text transmission field.';
    default:
      return 'Speech recognition failed. Use the text transmission field.';
  }
}

export class BrowserSpeechRecognitionProvider implements SpeechRecognitionProvider {
  private recognition: BrowserRecognition | null = null;

  isSupported(): boolean {
    return getRecognitionConstructor() !== null;
  }

  start(callbacks: RecognitionCallbacks): void {
    const Constructor = getRecognitionConstructor();
    if (!Constructor) {
      callbacks.onError('Speech recognition is not supported in this browser. Use text fallback.');
      return;
    }

    this.abort();
    const recognition = new Constructor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        transcript += result[0].transcript;
        isFinal = isFinal || result.isFinal;
      }
      callbacks.onTranscript(transcript.trim(), isFinal);
    };
    recognition.onerror = (event) => callbacks.onError(errorMessage(event.error));
    recognition.onend = () => callbacks.onEnd();
    this.recognition = recognition;

    try {
      recognition.start();
    } catch {
      callbacks.onError('Microphone could not be started. Use the text transmission field.');
    }
  }

  stop(): void {
    this.recognition?.stop();
  }

  abort(): void {
    if (!this.recognition) return;
    this.recognition.onresult = null;
    this.recognition.onerror = null;
    this.recognition.onend = null;
    this.recognition.abort();
    this.recognition = null;
  }
}
