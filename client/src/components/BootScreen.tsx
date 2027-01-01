interface BootScreenProps {
  onPowerOn: () => void;
  busy: boolean;
  error: string | null;
}

export function BootScreen({ onPowerOn, busy, error }: BootScreenProps) {
  return (
    <main className="boot-screen">
      <div className="boot-grain" />
      <section className="boot-card">
        <div className="boot-eyebrow">STUDIO RESERVE PRODUCTION</div>
        <h1>DEAD<span>AIR</span></h1>
        <p className="boot-tagline">FOUR SURVIVORS. FIVE SIGNALS. ONE OF THEM IS LYING.</p>
        <div className="boot-spec">VESPER RESEARCH STATION // 17 JUL 1998</div>
        <button type="button" className="power-switch" onClick={onPowerOn} disabled={busy}>
          <span className="power-led" />
          <span>{busy ? 'POWERING UP' : 'POWER ON'}</span>
        </button>
        <p className="boot-instruction">Headphones recommended. Microphone optional; text fallback is always available.</p>
        {error && <p className="boot-error" role="alert">{error}</p>}
      </section>
      <div className="boot-footer">EMERGENCY COMMUNICATIONS TERMINAL // SERIAL VR-1996-041</div>
    </main>
  );
}
