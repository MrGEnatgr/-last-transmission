export interface RecognitionCallbacks {
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface SpeechRecognitionProvider {
  isSupported(): boolean;
  start(callbacks: RecognitionCallbacks): void;
  stop(): void;
  abort(): void;
  whenIdle?(): Promise<void>;
}

export interface SynthesisCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface SpeechSynthesisProvider {
  isSupported(): boolean;
  speak(text: string, survivorId: string, callbacks?: SynthesisCallbacks): void;
  cancel(): void;
  setVolumeScale?(scale: number): void;
}
