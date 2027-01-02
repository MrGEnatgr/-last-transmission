import { useState } from 'react';
import type { RefObject } from 'react';
import type { ChannelId, PublicGameState, PublicTransmission } from '@dead-air/shared';
import type { usePushToTalk } from '../voice/usePushToTalk.js';

interface RelayRadioPanelProps {
  state: PublicGameState | null;
  selectedChannel: ChannelId;
  fifthRevealed: boolean;
  controller: ReturnType<typeof usePushToTalk>;
  receiving: boolean;
  busy: boolean;
  error: string | null;
  responseFallback?: boolean;
  playbackSource?: 'stepaudio' | 'browser' | 'pending';
  localLine: PublicTransmission | null;
  horrorLines?: PublicTransmission[];
  subtitles: boolean;
  promiseChoice: boolean;
  promisePending: boolean;
  relaySync: 'idle' | 'pending' | 'confirmed' | 'failed';
  inputRef: RefObject<HTMLInputElement | null>;
  onSelectChannel: (channel: ChannelId) => void;
  onPromise: (made: boolean) => void;
  onRetrySync: () => void;
  onClearError: () => void;
}

const FREQUENCIES: Record<ChannelId, string> = {
  '01': '121.500',
  '02': '121.525',
  '03': '122.250',
  '04': '123.975',
  '05': '---.---',
};

function speakerLabel(entry: PublicTransmission): string {
  if (entry.speaker === 'operator') return 'OPERATOR';
  if (entry.speaker === 'system') return 'RELAY';
  return entry.survivorId?.toUpperCase() ?? 'SURVIVOR';
}

export function RelayRadioPanel(props: RelayRadioPanelProps) {
  const [text, setText] = useState('');
  const recent = props.state?.log.filter((entry) => entry.speaker !== 'system').slice(-2) ?? [];
  const horrorLines = props.horrorLines ?? [];
  const selectedSurvivor = props.state
    ? Object.values(props.state.survivors).find((survivor) => survivor.channelId === props.selectedChannel)
    : null;
  const recording = props.controller.phase === 'recording';
  const processing = props.controller.phase === 'processing' || props.busy;
  const locked = props.receiving || processing;

  return (
    <section className="relay-radio-panel" aria-label="Relay 04 radio workstation">
      <div className="relay-radio-heading">
        <div>
          <span>RELAY 04 // VESPER LINK</span>
          <strong>CH {props.selectedChannel} {selectedSurvivor?.name.toUpperCase() ?? 'UNKNOWN'}</strong>
        </div>
        <small>
          {FREQUENCIES[props.selectedChannel]} MHz // {props.responseFallback ? 'STEP 5 FALLBACK — DETERMINISTIC' : props.state?.provider.label ?? 'CONNECTING'}
          {props.playbackSource === 'browser' ? ' // BROWSER SPEECH FALLBACK' : props.playbackSource === 'stepaudio' ? ' // STEPAUDIO LIVE' : ''}
        </small>
      </div>

      <div className="relay-channel-bank" aria-label="Radio channels">
        {(['01', '02', '03', '04', '05'] as ChannelId[]).map((channel) => {
          const disabled = channel === '05' && !props.fifthRevealed;
          return (
            <button
              type="button"
              key={channel}
              className={props.selectedChannel === channel ? 'selected' : ''}
              disabled={disabled || locked}
              onClick={() => props.onSelectChannel(channel)}
              aria-label={`Select channel ${channel}${disabled ? ' (no signal)' : ''}`}
            >
              <span>{channel}</span>
              <small>{disabled ? 'NO SIGNAL' : FREQUENCIES[channel]}</small>
            </button>
          );
        })}
      </div>

      {props.subtitles && (
        <div className="relay-subtitles" aria-live="polite">
          {props.localLine && (
            <div className={`relay-subtitle ${props.localLine.speaker}`}>
              <span>{speakerLabel(props.localLine)}</span>
              <p>{props.localLine.text}</p>
            </div>
          )}
          {recent.map((entry) => (
            <div key={entry.id} className={`relay-subtitle ${entry.speaker}`}>
              <span>{speakerLabel(entry)}</span>
              <p>{entry.text}</p>
            </div>
          ))}
          {horrorLines.map((entry) => (
            <div key={entry.id} className={`relay-subtitle ${entry.speaker}`}>
              <span>{speakerLabel(entry)}</span>
              <p>{entry.text}</p>
            </div>
          ))}
          {!props.localLine && recent.length === 0 && <p className="relay-subtitle-empty">AWAITING CARRIER</p>}
        </div>
      )}

      {props.promiseChoice && (
        <div className="relay-promise" role="group" aria-label="Mercer asks for a promise">
          <span>{props.promisePending ? 'AWAITING CONFIRMATION' : 'MERCER IS WAITING'}</span>
          <button type="button" disabled={props.promisePending || locked} onClick={() => props.onPromise(true)}>I WILL STAY ON THE RADIO</button>
          <button type="button" disabled={props.promisePending || locked} onClick={() => props.onPromise(false)}>SAY NOTHING</button>
        </div>
      )}

      {(props.relaySync === 'pending' || props.relaySync === 'failed') && (
        <div className="relay-sync-status" role="status">
          <span>{props.relaySync === 'pending' ? 'SYNCING CARRIER 05…' : 'CARRIER 05 SYNC FAILED'}</span>
          {props.relaySync === 'failed' && <button type="button" onClick={props.onRetrySync}>RETRY SYNC</button>}
        </div>
      )}

      <div className="relay-ptt-row">
        <button
          type="button"
          className={`relay-ptt ${recording ? 'pressed' : ''}`}
          disabled={locked || !props.state}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            props.controller.start();
          }}
          onPointerUp={() => props.controller.stop()}
          onPointerCancel={() => props.controller.stop()}
        >
          {recording ? 'RELEASE TO SEND' : 'HOLD SPACE / PTT'}
        </button>
        <span>{recording ? 'MIC OPEN' : props.receiving ? 'RX AUDIO' : processing ? 'PROCESSING' : 'STANDBY'}</span>
      </div>

      <form
        className="relay-text-fallback"
        onSubmit={(event) => {
          event.preventDefault();
          if (!text.trim() || locked) return;
          props.controller.submitText(text);
          setText('');
        }}
      >
        <label htmlFor="relay-transmission-text">TEXT FALLBACK</label>
        <input
          id="relay-transmission-text"
          ref={props.inputRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={500}
          placeholder="Type a transmission if the microphone is unavailable..."
          disabled={locked}
        />
        <button type="submit" disabled={locked || !text.trim()}>SEND</button>
      </form>

      {(props.error || props.controller.error) && (
        <div className="relay-radio-error" role="alert">
          <span>{props.error ?? props.controller.error}</span>
          <button type="button" onClick={() => { props.onClearError(); props.controller.resetError(); }}>DISMISS</button>
        </div>
      )}
      <small className="relay-radio-help">E LEAVE WORKSTATION // TAB TEXT FALLBACK // 1–5 CHANNELS</small>
    </section>
  );
}
