import type { AudioDiagnostics, AsrAudioResponse, TtsRequest } from '@dead-air/shared';

async function readError(response: Response): Promise<string> {
  const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
  return payload?.error?.message ?? `Audio request failed with status ${response.status}.`;
}

export async function getAudioDiagnostics(signal?: AbortSignal): Promise<AudioDiagnostics> {
  const response = await fetch('/api/audio/diagnostics', { signal });
  if (!response.ok) throw new Error(await readError(response));
  return response.json() as Promise<AudioDiagnostics>;
}

export async function synthesizeAudio(
  request: TtsRequest,
  signal?: AbortSignal,
): Promise<{ audio: ArrayBuffer; contentType: string; provider: string; latencyMs: number; cached: boolean }> {
  const response = await fetch('/api/audio/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.ok) throw new Error(await readError(response));
  return {
    audio: await response.arrayBuffer(),
    contentType: response.headers.get('content-type') ?? 'audio/mpeg',
    provider: response.headers.get('x-audio-provider') ?? 'UNKNOWN',
    latencyMs: Number(response.headers.get('x-audio-latency-ms') ?? 0),
    cached: response.headers.get('x-audio-cached') === '1',
  };
}

export async function transcribeAudio(
  audio: Blob,
  durationMs: number,
  signal?: AbortSignal,
  sessionId?: string,
): Promise<AsrAudioResponse> {
  const form = new FormData();
  form.set('audio', audio, 'transmission.wav');
  if (sessionId) form.set('sessionId', sessionId);
  const response = await fetch('/api/audio/asr', {
    method: 'POST',
    headers: { 'x-audio-duration-ms': String(Math.round(durationMs)) },
    body: form,
    signal,
  });
  if (!response.ok) throw new Error(await readError(response));
  return response.json() as Promise<AsrAudioResponse>;
}

export async function reportAudioFallback(
  sessionId: string,
  operation: 'asr' | 'tts',
): Promise<void> {
  const response = await fetch(`/api/session/${sessionId}/fallback`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operation }),
  });
  if (!response.ok) throw new Error(await readError(response));
}
