import { ROOM_DEFINITIONS, getRoomDefinition } from '@dead-air/shared';
import type { PublicGameState, PublicSurvivorState, RoomId } from '@dead-air/shared';

interface FacilityMapProps {
  state: PublicGameState;
}

function roomCenter(roomId: RoomId): { x: number; y: number } {
  const room = getRoomDefinition(roomId);
  return { x: room.x + room.width / 2, y: room.y + room.height / 2 };
}

function survivorPosition(survivor: PublicSurvivorState, index: number): { x: number; y: number } | null {
  if (survivor.movement) {
    const from = roomCenter(survivor.movement.from);
    const to = roomCenter(survivor.movement.to);
    const progress = 1 - survivor.movement.remainingSeconds / survivor.movement.totalSeconds;
    return {
      x: from.x + (to.x - from.x) * progress,
      y: from.y + (to.y - from.y) * progress,
    };
  }
  if (!survivor.location) return null;
  const center = roomCenter(survivor.location);
  return { x: center.x + (index % 2) * 18 - 9, y: center.y + (index % 3) * 12 - 12 };
}

export function FacilityMap({ state }: FacilityMapProps) {
  const connections = new Set<string>();
  const survivors = Object.values(state.survivors).filter(
    (survivor) => survivor.status === 'alive' && !survivor.evacuated,
  );

  return (
    <svg
      className="facility-map"
      viewBox="0 0 900 540"
      role="img"
      aria-label="Live Vesper Research Station facility schematic"
    >
      <defs>
        <pattern id="map-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" strokeWidth="0.35" opacity="0.16" />
        </pattern>
        <filter id="phosphor-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="900" height="540" fill="url(#map-grid)" />
      <text x="28" y="28" className="map-kicker">VESPER STATION // LEVEL 01</text>
      <text x="872" y="28" textAnchor="end" className="map-kicker">LIVE TELEMETRY</text>

      {ROOM_DEFINITIONS.flatMap((room) =>
        room.connections
          .filter((connection) => {
            const key = [room.id, connection].sort().join(':');
            if (connections.has(key)) return false;
            connections.add(key);
            return true;
          })
          .map((connection) => {
            const from = roomCenter(room.id);
            const to = roomCenter(connection);
            return (
              <line
                key={`${room.id}-${connection}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className="map-corridor"
              />
            );
          }),
      )}

      {ROOM_DEFINITIONS.map((room) => {
        const roomState = state.rooms[room.id];
        const sealed = room.id === 'lab-b' && state.doors['lab-b-seal'].locked;
        return (
          <g key={room.id} data-room={room.id} className={`map-room ${roomState.hazard} ${sealed ? 'sealed' : ''} ${state.extractionOpen && room.id === state.extractionRoom ? 'extraction' : ''}`}>
              <title>{room.name}</title>
            <rect x={room.x} y={room.y} width={room.width} height={room.height} rx="2" />
            <text x={room.x + 10} y={room.y + 22} className="room-label">{room.shortName}</text>
            <text x={room.x + room.width - 10} y={room.y + room.height - 10} textAnchor="end" className="room-temp">
              {Math.round(roomState.temperature)}°C
            </text>
            {sealed && <text x={room.x + room.width / 2} y={room.y + room.height / 2 + 4} textAnchor="middle" className="sealed-label">SEALED</text>}
            {state.extractionOpen && room.id === state.extractionRoom && (
              <text x={room.x + room.width / 2} y={room.y + room.height / 2 + 4} textAnchor="middle" className="extraction-label">EXTRACTION OPEN</text>
            )}
          </g>
        );
      })}

      {survivors.map((survivor, index) => {
        const position = survivorPosition(survivor, index);
        if (!position) return null;
        return (
          <g key={survivor.id} data-survivor={survivor.id} className="survivor-marker" filter="url(#phosphor-glow)">
            <circle cx={position.x} cy={position.y} r="8" />
            <circle cx={position.x} cy={position.y} r="3" className="survivor-core" />
            <text x={position.x + 12} y={position.y + 4} className="survivor-label">
              {survivor.name.split(' ').at(-1)?.toUpperCase()}
            </text>
          </g>
        );
      })}

      {survivors.filter((survivor) => survivor.movement).map((survivor) => {
        const from = roomCenter(survivor.movement!.from);
        const to = roomCenter(survivor.movement!.to);
        return (
          <g key={`movement-${survivor.id}`} data-movement={survivor.id}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="movement-route" />
            <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 10} textAnchor="middle" className="movement-label">
              IN TRANSIT
            </text>
          </g>
        );
      })}

      {state.survivors.vale.radioConnected && (
        <g className="unknown-signal" data-survivor="vale">
          <circle cx="852" cy="492" r="6" />
          <circle cx="852" cy="492" r="14" className="unknown-pulse" />
          <text x="838" y="496" textAnchor="end" className="unknown-label">UNKNOWN SIGNAL</text>
        </g>
      )}

      <text x="28" y="516" className="map-footer">TEMPERATURE TELEMETRY // UPDATED ON CARRIER</text>
    </svg>
  );
}
