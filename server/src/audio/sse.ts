export async function* readSseEvents(
  response: Response,
  signal?: AbortSignal,
): AsyncGenerator<Record<string, unknown>> {
  if (!response.body) throw new Error('SSE response has no body.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let dataLines: string[] = [];

  const abort = () => void reader.cancel();
  signal?.addEventListener('abort', abort, { once: true });

  const dispatch = (): Record<string, unknown> | null => {
    const data = dataLines.join('\n');
    dataLines = [];
    if (data === '[DONE]') return { __done: true };
    return data ? JSON.parse(data) as Record<string, unknown> : null;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        let line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line === '') {
          const event = dispatch();
          if (event?.__done) return;
          if (event) yield event;
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trimStart());
        }
        newline = buffer.indexOf('\n');
      }
    }

    signal?.throwIfAborted();
  } finally {
    signal?.removeEventListener('abort', abort);
    try { await reader.cancel(); } catch { /* stream may already be closed */ }
    reader.releaseLock();
  }
}
