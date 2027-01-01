import type { RoomDefinition, RoomId, RoomState } from '../types.js';

export const ROOM_DEFINITIONS: RoomDefinition[] = [
  {
    id: 'communications',
    name: 'Communications',
    shortName: 'COMMS',
    x: 40,
    y: 40,
    width: 170,
    height: 110,
    connections: ['central-corridor', 'security'],
  },
  {
    id: 'security',
    name: 'Security Office',
    shortName: 'SECURITY',
    x: 40,
    y: 190,
    width: 170,
    height: 100,
    connections: ['communications', 'central-corridor', 'emergency-shelter'],
  },
  {
    id: 'central-corridor',
    name: 'Central Corridor',
    shortName: 'CENTRAL',
    x: 250,
    y: 40,
    width: 180,
    height: 360,
    connections: ['communications', 'security', 'medical', 'lab-a', 'storage', 'emergency-shelter'],
  },
  {
    id: 'medical',
    name: 'Medical Bay',
    shortName: 'MEDICAL',
    x: 470,
    y: 40,
    width: 160,
    height: 100,
    connections: ['central-corridor', 'lab-a'],
  },
  {
    id: 'lab-a',
    name: 'Laboratory A',
    shortName: 'LAB A',
    x: 670,
    y: 40,
    width: 170,
    height: 100,
    connections: ['central-corridor', 'medical', 'lab-b'],
  },
  {
    id: 'lab-b',
    name: 'Laboratory B',
    shortName: 'LAB B',
    x: 670,
    y: 180,
    width: 170,
    height: 110,
    connections: ['lab-a'],
  },
  {
    id: 'storage',
    name: 'Storage',
    shortName: 'STORAGE',
    x: 470,
    y: 190,
    width: 160,
    height: 100,
    connections: ['central-corridor', 'generator', 'maintenance-tunnel'],
  },
  {
    id: 'generator',
    name: 'Generator Room',
    shortName: 'GENERATOR',
    x: 470,
    y: 330,
    width: 160,
    height: 110,
    connections: ['storage', 'maintenance-tunnel'],
  },
  {
    id: 'maintenance-tunnel',
    name: 'Maintenance Tunnel',
    shortName: 'TUNNEL',
    x: 250,
    y: 440,
    width: 380,
    height: 60,
    connections: ['storage', 'generator'],
  },
  {
    id: 'emergency-shelter',
    name: 'Emergency Shelter',
    shortName: 'SHELTER',
    x: 40,
    y: 330,
    width: 170,
    height: 110,
    connections: ['central-corridor', 'security'],
  },
];

const ROOM_MAP = new Map(ROOM_DEFINITIONS.map((room) => [room.id, room]));

export function isRoomId(value: string): value is RoomId {
  return ROOM_MAP.has(value as RoomId);
}

export function getRoomDefinition(roomId: RoomId): RoomDefinition {
  const room = ROOM_MAP.get(roomId);
  if (!room) {
    throw new Error(`Unknown room: ${roomId}`);
  }
  return room;
}

export function getAdjacentRooms(roomId: RoomId): RoomId[] {
  return [...getRoomDefinition(roomId).connections];
}

export function createRoomStates(): Record<RoomId, RoomState> {
  const temperatures: Record<RoomId, number> = {
    communications: -12,
    medical: -10,
    generator: -24,
    'central-corridor': -16,
    'lab-a': -18,
    'lab-b': -30,
    storage: -22,
    security: -14,
    'maintenance-tunnel': -48,
    'emergency-shelter': -8,
  };

  const hazards: Record<RoomId, RoomState['hazard']> = {
    communications: 'none',
    medical: 'none',
    generator: 'electrical',
    'central-corridor': 'none',
    'lab-a': 'none',
    'lab-b': 'sealed',
    storage: 'none',
    security: 'none',
    'maintenance-tunnel': 'cold',
    'emergency-shelter': 'none',
  };

  return Object.fromEntries(
    ROOM_DEFINITIONS.map((room) => [
      room.id,
      {
        id: room.id,
        name: room.name,
        temperature: temperatures[room.id],
        powered: room.id === 'communications' || room.id === 'central-corridor' || room.id === 'security',
        hazard: hazards[room.id],
      },
    ]),
  ) as Record<RoomId, RoomState>;
}
