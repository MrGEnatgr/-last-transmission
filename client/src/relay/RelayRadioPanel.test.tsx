import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RelayRadioPanel } from './RelayRadioPanel.js';

const controller = {
  phase: 'idle',
  error: null,
  start: () => undefined,
  stop: () => undefined,
  submitText: () => undefined,
  resetError: () => undefined,
} as never;

const props = {
  state: null,
  selectedChannel: '02' as const,
  fifthRevealed: false,
  controller,
  receiving: false,
  busy: false,
  error: null,
  localLine: {
    id: 'line-1',
    channelId: '02' as const,
    speaker: 'survivor' as const,
    survivorId: 'mercer' as const,
    text: 'Do you copy?',
    timestamp: 0,
  },
  promiseChoice: false,
  promisePending: false,
  relaySync: 'idle' as const,
  inputRef: { current: null },
  onSelectChannel: () => undefined,
  onPromise: () => undefined,
  onRetrySync: () => undefined,
  onClearError: () => undefined,
};

describe('RelayRadioPanel subtitles', () => {
  it('shows dialogue captions by default', () => {
    const markup = renderToStaticMarkup(<RelayRadioPanel {...props} subtitles />);
    expect(markup).toContain('Do you copy?');
  });

  it('hides dialogue captions when subtitles are disabled', () => {
    const markup = renderToStaticMarkup(<RelayRadioPanel {...props} subtitles={false} />);
    expect(markup).not.toContain('Do you copy?');
  });
});
