export type PttPhase = 'idle' | 'recording' | 'processing' | 'receiving';

export interface PttState {
  phase: PttPhase;
  transcript: string;
  error: string | null;
}

export type PttAction =
  | { type: 'START' }
  | { type: 'STOP'; transcript: string }
  | { type: 'UPDATE_TRANSCRIPT'; transcript: string }
  | { type: 'RECEIVE' }
  | { type: 'COMPLETE' }
  | { type: 'FAIL'; message: string }
  | { type: 'RESET_ERROR' };

export const initialPttState: PttState = {
  phase: 'idle',
  transcript: '',
  error: null,
};

export function pttReducer(state: PttState, action: PttAction): PttState {
  switch (action.type) {
    case 'START':
      if (state.phase === 'receiving') {
        return { ...state, error: 'Receive only. Transmission is locked while a survivor is speaking.' };
      }
      if (state.phase === 'processing') return state;
      return { phase: 'recording', transcript: '', error: null };
    case 'STOP': {
      if (state.phase !== 'recording') return state;
      const transcript = action.transcript.trim();
      if (!transcript) {
        return { phase: 'idle', transcript: '', error: 'No speech detected. Type a transmission instead.' };
      }
      return { phase: 'processing', transcript, error: null };
    }
    case 'UPDATE_TRANSCRIPT':
      return state.phase === 'recording' ? { ...state, transcript: action.transcript } : state;
    case 'RECEIVE':
      return { phase: 'receiving', transcript: state.transcript, error: null };
    case 'COMPLETE':
      return { ...initialPttState };
    case 'FAIL':
      return { phase: 'idle', transcript: '', error: action.message };
    case 'RESET_ERROR':
      return { ...state, error: null };
  }
}
