import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ActionResult, ChannelId, PublicGameState, PublicTransmission } from '@dead-air/shared';
import type { usePushToTalk } from '../voice/usePushToTalk.js';
import { Waveform } from './Waveform.js';

type RadioController = ReturnType<typeof usePushToTalk>;

interface RadioConsoleProps {
  state: PublicGameState;
  selectedChannel: ChannelId;
  latestTransmission: PublicTransmission | null;
  controller: RadioController;
  receiving: boolean;
  busy: boolean;
  error: string | null;
  actionResult: ActionResult | null;
  onClearError: () => void;
}

function speakerLabel(entry: PublicTransmission): string {
  if (entry.speaker === 'operator') return 'OPERATOR';
  if (entry.speaker === 'system') return 'SYSTEM';
  return entry.survivorId?.toUpperCase() ?? 'SURVIVOR';
}

export function RadioConsole({
  state,
  selectedChannel,
  latestTransmission,
  controller,
  receiving,
  busy,
  error,
  actionResult,
  onClearError,
}: RadioConsoleProps) {
  const [text, setText] = useState('');
  const recent = state.log.filter((entry) => entry.speaker !== 'system').slice(-2);
  const selectedSurvivor = Object.values(state.survivors).find((survivor) => survivor.channelId === selectedChannel);
  const recording = controller.phase === 'recording';
  const processing = controller.phase === 'processing' || busy;
  const locked = receiving || processing;
  const status = recording ? 'TRANSMITTING' : receiving ? 'RECEIVING' : processing ? 'PROCESSING' : 'HOLD SPACE TO TRANSMIT';

  const submitText = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || locked) return;
    controller.submitText(text);
    setText('');
  };

  return (
    <section className="radio-console" aria-label="Operator communication controls">
      <div className="ptt-bank">
        <div className="panel-heading"><span>PUSH TO TALK</span><span className="panel-code">PTT / 01</span></div>
        <div className="ptt-hardware">
          <div className={`tx-rx-lights ${recording ? 'tx' : ''} ${receiving ? 'rx' : ''}`}>
            <span><i /> TX</span>
            <span><i /> RX</span>
          </div>
          <button
            type="button"
            className={`ptt-switch ${recording ? 'pressed' : ''}`}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              controller.start();
            }}
            onPointerUp={() => controller.stop()}
            onPointerCancel={() => controller.stop()}
            disabled={locked}
            aria-label="Hold to transmit on the selected radio channel"
          >
            <span className="ptt-cap" />
            <small>{recording ? 'RELEASE TO SEND' : 'HOLD'}</small>
          </button>
        </div>
        <div className={`ptt-status ${recording ? 'active' : ''} ${receiving ? 'receiving' : ''}`}>{status}</div>
      </div>

      <div className="audio-bank">
        <div className="audio-heading">
          <span>CH {selectedChannel} // {selectedSurvivor?.name.toUpperCase() ?? 'UNKNOWN'}</span>
          <span>{recording ? 'MIC OPEN' : receiving ? 'RX AUDIO' : 'STANDBY'}</span>
        </div>
        <Waveform active={recording || receiving} receiving={receiving} />
        <div className="subtitle-strip" aria-live="polite">
          {recent.map((entry) => (
            <div key={entry.id} className={`subtitle-line ${entry.speaker}`}>
              <span>{speakerLabel(entry)}</span>
              <p>{entry.text}</p>
            </div>
          ))}
          {recent.length === 0 && <div className="subtitle-line system"><span>SYSTEM</span><p>Awaiting carrier.</p></div>}
          {actionResult && !actionResult.accepted && (
            <div className="action-rejection" role="status">
              <strong>ACTION REJECTED</strong>
              <span>{actionResult.reason}</span>
            </div>
          )}
        </div>
        <form className="text-fallback" onSubmit={submitText}>
          <label htmlFor="transmission-text">TEXT FALLBACK</label>
          <input
            id="transmission-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
            placeholder="Type a transmission if the microphone is unavailable..."
            disabled={locked}
          />
          <button type="submit" disabled={locked || !text.trim()}>SEND</button>
        </form>
      </div>

      <div className="log-bank">
        <div className="panel-heading"><span>TRANSMISSION LOG</span><span className="panel-code">AUDIO / TX</span></div>
        <div className="transmission-log">
          {state.log.slice(-12).map((entry) => (
            <div key={entry.id} className={`log-entry ${entry.speaker}`}>
              <time>{new Date(entry.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
              <span>CH {entry.channelId}</span>
              <p>{entry.text}</p>
            </div>
          ))}
        </div>
        {latestTransmission && <div className="log-footer">LAST PACKET {latestTransmission.id.toUpperCase()} // {latestTransmission.speaker.toUpperCase()}</div>}
      </div>

      {(error || controller.error) && (
        <div className="console-error" role="alert">
          <span>{error ?? controller.error}</span>
          <button type="button" onClick={() => { onClearError(); controller.resetError(); }}>DISMISS</button>
        </div>
      )}
    </section>
  );
}
