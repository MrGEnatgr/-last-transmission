import type { EntityTransmissionInput, EntityTransmissionResult, PublicGameState, PublicTransmissionResult, RelayEvent, SessionOptions, TransmissionInput } from '@dead-air/shared';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...init?.headers,
    },
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'object' &&
      payload.error !== null &&
      'message' in payload.error &&
      typeof payload.error.message === 'string'
        ? payload.error.message
        : undefined;
    throw new Error(message ?? `Request failed with status ${response.status}.`);
  }

  return payload as T;
}

export async function createSession(options: SessionOptions = {}): Promise<PublicGameState> {
  const payload = await request<{ state: PublicGameState }>('/api/session', {
    method: 'POST',
    body: JSON.stringify(options),
  });
  return payload.state;
}

export async function getSession(sessionId: string, signal?: AbortSignal): Promise<PublicGameState> {
  const payload = await request<{ state: PublicGameState }>(`/api/session/${sessionId}`, { signal });
  return payload.state;
}

export async function restartSession(sessionId: string): Promise<PublicGameState> {
  const payload = await request<{ state: PublicGameState }>(`/api/session/${sessionId}/restart`, { method: 'POST' });
  return payload.state;
}

export async function applyRelayEvent(sessionId: string, event: RelayEvent, signal?: AbortSignal): Promise<PublicGameState> {
  const payload = await request<{ state: PublicGameState }>(`/api/session/${sessionId}/relay-event`, {
    method: 'POST',
    body: JSON.stringify(event),
    signal,
  });
  return payload.state;
}

export async function transmit(
  sessionId: string,
  input: TransmissionInput,
  signal?: AbortSignal,
): Promise<PublicTransmissionResult> {
  return request<PublicTransmissionResult>(`/api/session/${sessionId}/transmit`, {
    method: 'POST',
    body: JSON.stringify({ ...input, requestId: input.requestId ?? globalThis.crypto.randomUUID() }),
    signal,
  });
}

export async function transmitEntity(
  sessionId: string,
  input: EntityTransmissionInput,
  signal?: AbortSignal,
): Promise<Omit<EntityTransmissionResult, 'state'> & { state: PublicGameState }> {
  return request<Omit<EntityTransmissionResult, 'state'> & { state: PublicGameState }>(`/api/session/${sessionId}/entity`, {
    method: 'POST',
    body: JSON.stringify({ ...input, requestId: input.requestId ?? globalThis.crypto.randomUUID() }),
    signal,
  });
}
