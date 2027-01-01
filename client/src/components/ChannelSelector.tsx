import type { ChannelId, PublicGameState, PublicSurvivorState } from '@dead-air/shared';

interface ChannelSelectorProps {
  state: PublicGameState;
  selectedChannel: ChannelId;
  onSelect: (channelId: ChannelId) => void;
}

const FREQUENCIES: Record<ChannelId, string> = {
  '01': '121.500',
  '02': '121.525',
  '03': '121.550',
  '04': '121.575',
  '05': '121.600',
};

const ROLES: Record<PublicSurvivorState['id'], string> = {
  ward: 'STATION DIRECTOR',
  mercer: 'MAINTENANCE ENGINEER',
  park: 'RESEARCH ASSISTANT',
  sokolov: 'SECURITY OFFICER',
  vale: 'IDENTITY UNCONFIRMED',
};

export function ChannelSelector({ state, selectedChannel, onSelect }: ChannelSelectorProps) {
  const channels = Object.values(state.survivors).filter(
    (survivor) => survivor.id !== 'vale' || state.flags.fifthSignal,
  );
  const selected = Object.values(state.survivors).find((survivor) => survivor.channelId === selectedChannel);

  return (
    <section className="channel-rack" aria-label="Emergency radio channels">
      <div className="panel-heading">
        <span>VHF EMERGENCY RADIO</span>
        <span className="panel-code">RX / TX</span>
      </div>

      <div className="frequency-display">
        <div>
          <span className="display-label">ACTIVE FREQUENCY</span>
          <strong>{FREQUENCIES[selectedChannel]}</strong>
          <span className="display-unit">MHz</span>
        </div>
        <div className="signal-bars" aria-label="Signal strength">
          <i /><i /><i /><i /><i />
        </div>
      </div>

      <div className="channel-list">
        {channels.map((survivor) => {
          const active = survivor.channelId === selectedChannel;
          const unknown = survivor.id === 'vale';
          return (
            <button
              key={survivor.id}
              type="button"
              data-channel={survivor.channelId}
              className={`channel-key ${active ? 'active' : ''} ${unknown ? 'unknown' : ''}`}
              onClick={() => onSelect(survivor.channelId)}
              aria-pressed={active}
              disabled={!survivor.radioConnected || survivor.evacuated || (survivor.status !== 'alive' && !unknown)}
            >
              <span className="channel-number">{survivor.channelId}</span>
              <span className="channel-copy">
                <strong>{unknown ? 'UNKNOWN' : survivor.name.replace('Dr. ', '')}</strong>
                <small>{ROLES[survivor.id]} // {survivor.radioConnected ? 'CARRIER' : 'NO CARRIER'}</small>
              </span>
              <span className={`channel-led ${survivor.radioConnected ? 'on' : ''}`} />
            </button>
          );
        })}
      </div>

      <div className="channel-readout">
        <span>SELECTED</span>
        <strong>{selected?.name.toUpperCase() ?? 'NO SIGNAL'}</strong>
        <small>{selected?.radioConnected ? 'CARRIER LOCKED' : 'NO CARRIER'}</small>
        {selected && <p>{selected.objective}</p>}
        {selected && <small>{selected.activity.toUpperCase()} // {selected.condition.toUpperCase()}</small>}
      </div>
    </section>
  );
}
