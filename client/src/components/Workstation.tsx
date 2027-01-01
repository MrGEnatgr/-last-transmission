import { useEffect, useState } from 'react';
import type { ActionResult, AudioDiagnostics, ChannelId, PublicGameState, PublicTransmission } from '@dead-air/shared';
import type { usePushToTalk } from '../voice/usePushToTalk.js';
import { ArchivePanel } from './ArchivePanel.js';
import { ChannelSelector } from './ChannelSelector.js';
import { FacilityMap } from './FacilityMap.js';
import { IncidentReportPanel } from './IncidentReportPanel.js';
import { RadioConsole } from './RadioConsole.js';
import { Telemetry } from './Telemetry.js';

export interface WorkstationProps {
  state: PublicGameState;
  selectedChannel: ChannelId;
  latestTransmission: PublicTransmission | null;
  audioDiagnostics: AudioDiagnostics | null;
  controller: ReturnType<typeof usePushToTalk>;
  receiving: boolean;
  busy: boolean;
  error: string | null;
  actionResult: ActionResult | null;
  booting: boolean;
  archiveOpen: boolean;
  onArchiveOpen: () => void;
  onArchiveClose: () => void;
  onSelectChannel: (channelId: WorkstationProps['selectedChannel']) => void;
  onRestart: () => void;
  onClearError: () => void;
}

export function Workstation(props: WorkstationProps) {
  const { state } = props;
  const [reportOpen, setReportOpen] = useState(false);
  const hasReport = Boolean(state.report);
  useEffect(() => {
    if (hasReport) setReportOpen(true);
  }, [hasReport]);
  const stationTime = new Date(state.startedAt + state.elapsedSeconds * 1000).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <main className="workstation">
      <div className="workstation-vignette" />
      <header className="top-strip">
        <div className="station-brand">
          <strong>DEAD AIR</strong>
          <span>VESPER EMERGENCY COMMUNICATIONS</span>
        </div>
        <div className="station-clock"><span>17 JUL 1998</span><strong>{stationTime}</strong><small>STATION TIME</small></div>
        <div className={`provider-badge ${state.provider.mode}`}>
          <i /> {state.provider.label}
        </div>
        <button type="button" className="metal-button" onClick={props.onArchiveOpen}>PERSONNEL ARCHIVE</button>
        {state.report && <button type="button" className="metal-button" onClick={() => setReportOpen(true)}>INCIDENT REPORT</button>}
        <button type="button" className="metal-button danger" onClick={props.onRestart} disabled={props.busy}>RESTART</button>
      </header>

      <div className="console-grid">
        <ChannelSelector state={state} selectedChannel={props.selectedChannel} onSelect={props.onSelectChannel} />

        <section className="crt-panel" aria-label="Facility schematic">
          <div className="panel-heading">
            <span>FACILITY SCHEMATIC</span>
            <span className="panel-code">LIVE / LEVEL 01</span>
          </div>
          <div className="crt-screen">
            <FacilityMap state={state} />
            <div className="crt-scanlines" />
          </div>
          <div className="map-legend">
            <span><i className="legend-survivor" /> SURVIVOR</span>
            <span><i className="legend-route" /> IN TRANSIT</span>
            <span><i className="legend-hazard" /> HAZARD</span>
            <span><i className="legend-sealed" /> SEALED</span>
          </div>
        </section>

        <Telemetry state={state} audioDiagnostics={props.audioDiagnostics} />
      </div>

      <RadioConsole
        key={state.sessionId}
        state={state}
        selectedChannel={props.selectedChannel}
        latestTransmission={props.latestTransmission}
        controller={props.controller}
        receiving={props.receiving}
        busy={props.busy}
        error={props.error}
        actionResult={props.actionResult}
        onClearError={props.onClearError}
      />

      <footer className="shortcut-strip">
        <span><kbd>SPACE</kbd> HOLD TO TRANSMIT</span>
        <span><kbd>1</kbd>–<kbd>5</kbd> SELECT CHANNEL</span>
        <span><kbd>ESC</kbd> CLOSE ARCHIVE</span>
        <span className="footer-status">LINK: {state.narrativeStage.toUpperCase()} // PWR {Math.round(state.emergencyPower)}%{state.demoMode ? ' // DEMO' : ''}</span>
      </footer>

      {props.archiveOpen && <ArchivePanel state={state} onClose={props.onArchiveClose} />}
      {reportOpen && state.report && <IncidentReportPanel state={state} onClose={() => setReportOpen(false)} />}

      {props.booting && (
        <div className="boot-sequence" role="status">
          <div className="boot-sequence-inner">
            <p>VESPER RESEARCH STATION</p>
            <p>EMERGENCY COMMUNICATIONS NETWORK</p>
            <p>17 JUL 1998</p>
            <p className="boot-warning">CONNECTION INTERRUPTED</p>
            <p>INITIALIZING FACILITY SCHEMATIC...</p>
            <p>FOUR SURVIVOR SIGNALS FOUND</p>
            <span>CARRIER 02 // ACTIVE</span>
          </div>
        </div>
      )}
    </main>
  );
}
