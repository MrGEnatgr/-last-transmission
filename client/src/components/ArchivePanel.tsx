import type { PublicGameState } from '@dead-air/shared';

interface ArchivePanelProps {
  state: PublicGameState;
  onClose: () => void;
}

const FILES = [
  { name: 'WARD, EVELYN', role: 'STATION DIRECTOR', status: 'ACTIVE', note: 'Clearance 04. Containment authority.' },
  { name: 'MERCER, DANIEL', role: 'MAINTENANCE ENGINEER', status: 'ACTIVE', note: 'Clearance 02. Mechanical systems.' },
  { name: 'PARK, NAOMI', role: 'RESEARCH ASSISTANT', status: 'ACTIVE', note: 'Clearance 01. Laboratory support.' },
  { name: 'SOKOLOV, VIKTOR', role: 'SECURITY OFFICER', status: 'ACTIVE', note: 'Clearance 03. Station security.' },
];

export function ArchivePanel({ state, onClose }: ArchivePanelProps) {
  return (
    <div className="archive-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="archive-panel" role="dialog" aria-modal="true" aria-label="Personnel archive" onMouseDown={(event) => event.stopPropagation()}>
        <div className="panel-heading">
          <span>VESPER PERSONNEL ARCHIVE</span>
          <button type="button" className="archive-close" onClick={onClose}>CLOSE</button>
        </div>
        <div className="archive-stamp">RESTRICTED // STATION DIRECTOR EYES ONLY</div>
        <div className="archive-files">
          {FILES.map((file) => (
            <article key={file.name} className="archive-file">
              <div><strong>{file.name}</strong><span>{file.status}</span></div>
              <small>{file.role}</small>
              <p>{file.note}</p>
            </article>
          ))}
          {state.flags.fifthSignal ? (
            <article className="archive-file deceased">
              <div><strong>VALE, ADRIAN</strong><span>DECEASED</span></div>
              <small>DEPUTY RESEARCHER</small>
              <p>Date of death: 06 JUL 1998. Laboratory B incident. Body not recovered.</p>
              <em>Carrier activity detected after death. No explanation on record.</em>
            </article>
          ) : (
            <article className="archive-file redacted">
              <div><strong>FILE 05</strong><span>REDACTED</span></div>
              <small>ACCESS REQUIRES ACTIVE CARRIER</small>
            </article>
          )}
        </div>
      </section>
    </div>
  );
}
