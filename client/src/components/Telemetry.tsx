import type { AudioDiagnostics, PublicGameState, PublicSurvivorState } from '@dead-air/shared';

interface TelemetryProps {
  state: PublicGameState;
  audioDiagnostics?: AudioDiagnostics | null;
}

function formatCountdown(seconds: number): string {
  const rounded = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`;
}

function Meter({ label, value, tone = 'green' }: { label: string; value: number; tone?: 'green' | 'amber' | 'red' }) {
  return (
    <div className={`meter ${tone}`}>
      <div className="meter-label"><span>{label}</span><strong>{Math.round(value)}</strong></div>
      <div className="meter-track"><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
    </div>
  );
}

function SurvivorRow({ survivor }: { survivor: PublicSurvivorState }) {
  return (
    <div className="vital-row">
      <div className="vital-name">
        <span>{survivor.name.replace('Dr. ', '')}</span>
        <small>{survivor.evacuated ? 'EVACUATED' : survivor.location?.replaceAll('-', ' ').toUpperCase() ?? 'UNKNOWN'}</small>
        <small>{survivor.condition.toUpperCase()} // {survivor.activity.toUpperCase()}</small>
      </div>
      <div className="vital-bars">
        <span title="Health"><i style={{ width: `${survivor.health}%` }} /></span>
        <span title={survivor.stressLabel} className="stress"><i style={{ width: `${survivor.stressLabel === 'panicking' ? 100 : survivor.stressLabel === 'strained' ? 75 : survivor.stressLabel === 'uneasy' ? 45 : 20}%` }} /></span>
        <span title={survivor.cooperationLabel} className="trust"><i style={{ width: `${survivor.cooperationLabel === 'trusting' ? 100 : survivor.cooperationLabel === 'cooperative' ? 70 : survivor.cooperationLabel === 'guarded' ? 40 : 15}%` }} /></span>
      </div>
    </div>
  );
}

export function Telemetry({ state, audioDiagnostics }: TelemetryProps) {
  const survivors = Object.values(state.survivors).filter(
    (survivor) => survivor.id !== 'vale' && (survivor.status === 'alive' || survivor.evacuated),
  );
  const temperatureTone = state.stationTemperature < -30 ? 'red' : state.stationTemperature < -18 ? 'amber' : 'green';
  const poweredSystems = Object.values(state.powerAllocation).filter(Boolean).length;

  return (
    <section className="telemetry-rack" aria-label="Emergency monitoring equipment">
      <div className="panel-heading">
        <span>EMERGENCY MONITOR</span>
        <span className="panel-code">SYS / 04</span>
      </div>

      <div className={`temperature-gauge ${temperatureTone}`}>
        <span className="display-label">STATION TEMPERATURE</span>
        <strong>{Math.round(state.stationTemperature)}<small>°C</small></strong>
        <span className="gauge-caption">{state.generatorOnline ? 'HEATING RECOVERING' : 'THERMAL LOSS CRITICAL'}</span>
      </div>

      <div className="telemetry-block">
        <Meter label="EMERGENCY POWER" value={state.emergencyPower} tone={state.emergencyPower < 30 ? 'red' : 'amber'} />
        <div className={`generator-status ${state.generatorOnline ? 'online' : ''}`}>
          <span className="status-lamp" />
          <div>
            <span>PRIMARY GENERATOR</span>
            <strong>{state.generatorOnline ? 'ONLINE' : 'OFFLINE'}</strong>
          </div>
        </div>
      </div>

      <div className="telemetry-block power-block">
        <div className="block-title"><span>POWER ALLOCATION</span><small>{poweredSystems} / {state.generatorCapacity}</small></div>
        {(['heating', 'medical', 'security', 'communications'] as const).map((system) => (
          <div key={system} className={`power-row ${state.powerAllocation[system] ? 'online' : ''}`}>
            <span className="status-lamp" />
            <strong>{system.toUpperCase()}</strong>
            <small>{state.powerAllocation[system] ? 'ONLINE' : 'OFFLINE'}</small>
          </div>
        ))}
      </div>

      <div className={`rescue-status ${state.extractionOpen ? 'open' : ''}`}>
        <div>
          <span className="display-label">RESCUE WINDOW</span>
          <strong>{formatCountdown(state.rescueSecondsRemaining)}</strong>
        </div>
        <span>{state.extractionOpen ? 'EXTRACTION OPEN' : state.rescueSecondsRemaining <= 120 ? 'AWAITING CONTACT' : 'RESCUE PENDING'}</span>
      </div>

      <div className="telemetry-block survivor-block">
        <div className="block-title"><span>SURVIVOR TELEMETRY</span><small>H / S / T</small></div>
        {survivors.map((survivor) => <SurvivorRow key={survivor.id} survivor={survivor} />)}
      </div>

      <div className="telemetry-block event-block">
        <div className="block-title"><span>STATION EVENTS</span><small>LIVE</small></div>
        {state.events.slice(-3).reverse().map((event) => (
          <p key={event.id}><time>{new Date(event.timestamp).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>{event.text}</p>
        ))}
        {state.events.length === 0 && <p>No significant station events recorded.</p>}
      </div>

      <details className="diagnostics-block">
        <summary>SESSION DIAGNOSTICS</summary>
        <div><span>AI REQUESTS</span><strong>{state.usage.requests}</strong></div>
        <div><span>TOKENS IN / OUT</span><strong>{state.usage.inputTokens} / {state.usage.outputTokens}</strong></div>
        <div><span>AI EST. COST</span><strong>{state.usage.costConfigured ? `¥${state.usage.estimatedCostCny.toFixed(4)}` : 'UNCONFIGURED'}</strong></div>
        <div><span>AI LATENCY</span><strong>{state.usage.totalLatencyMs} ms</strong></div>
        <div><span>AUDIO REQUESTS</span><strong>{state.usage.audioRequests}</strong></div>
        <div><span>AUDIO PROVIDER</span><strong>{audioDiagnostics?.providerLabel ?? 'UNKNOWN'}</strong></div>
        <div><span>AUDIO LATENCY</span><strong>{state.usage.audioLatencyMs} ms</strong></div>
        <div><span>AUDIO EST. COST</span><strong>¥{state.usage.audioEstimatedCostCny.toFixed(4)}</strong></div>
        <div><span>AUDIO FALLBACKS</span><strong>{state.usage.audioFallbacks}</strong></div>
        <div><span>AUDIO FAILURES</span><strong>{state.usage.audioFailures}</strong></div>
      </details>

      <div className="incident-warning">
        <span className="warning-triangle">!</span>
        <div>
          <strong>EXTERNAL COMMS FAILED</strong>
          <small>{state.extractionOpen ? 'EXTRACTION ROUTE CONFIRMED' : 'RESCUE ETA PENDING'}</small>
        </div>
      </div>
    </section>
  );
}
