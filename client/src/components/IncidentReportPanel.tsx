import type { PublicGameState } from '@dead-air/shared';

interface IncidentReportPanelProps {
  state: PublicGameState;
  onClose: () => void;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function IncidentReportPanel({ state, onClose }: IncidentReportPanelProps) {
  const report = state.report;
  if (!report) return null;

  return (
    <div className="report-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="report-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Incident report"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="panel-heading">
          <span>VESPER INCIDENT REPORT</span>
          <button type="button" className="report-close" onClick={onClose}>CLOSE</button>
        </div>
        <div className={`report-ending ${report.ending}`}>
          <span>FINAL OUTCOME</span>
          <strong>{report.ending.replace('-', ' ').toUpperCase()}</strong>
          <p>{report.summary}</p>
        </div>

        <div className="report-grid">
          <section>
            <h2>SURVIVOR OUTCOMES</h2>
            {report.survivorOutcomes.map((survivor) => (
              <div key={survivor.survivorId} className="report-outcome">
                <strong>{survivor.name}</strong>
                <span>{survivor.evacuated ? 'EVACUATED' : survivor.status.toUpperCase()}</span>
                <small>HEALTH {Math.round(survivor.health)}%</small>
              </div>
            ))}
          </section>

          <section>
            <h2>SIGNIFICANT DECISIONS</h2>
            {report.significantDecisions.length === 0 && <p className="report-empty">No accepted survival decisions were recorded.</p>}
            {report.significantDecisions.map((decision, index) => (
              <article key={`${decision.timestamp}-${index}`} className="report-decision">
                <time>{formatTime(decision.timestamp)}</time>
                <strong>{decision.survivorId.toUpperCase()} // {decision.action.type.replace('_', ' ').toUpperCase()}</strong>
                <p>“{decision.transcript}”</p>
                <small>{decision.reason}</small>
              </article>
            ))}
          </section>
        </div>

        <section className="report-timeline">
          <h2>EVENT TIMELINE</h2>
          {report.timeline.map((event) => (
            <div key={event.id} className="report-event">
              <time>{formatTime(event.timestamp)}</time>
              <span>{event.type.toUpperCase()}</span>
              <p>{event.text}</p>
            </div>
          ))}
        </section>
      </section>
    </div>
  );
}
