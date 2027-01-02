export interface Point2 { x: number; z: number }
export interface WallSegment { id: string; x1: number; z1: number; x2: number; z2: number; thickness: number }
export interface Footprint { id: string; minX: number; minZ: number; maxX: number; maxZ: number; height?: number }
export interface Aabb extends Footprint { height: number }
export interface RelayLayout {
  units: 'm';
  width: number;
  depth: number;
  grossArea: number;
  ceilingHeight: number;
  wallThickness: number;
  walls: WallSegment[];
  shutter: WallSegment;
  furniture: Footprint[];
  points: { radio: Point2; stores: Point2; pump: Point2; breaker: Point2; bunk: Point2; airlock: Point2; call: Point2 };
}

const wall = (id: string, x1: number, z1: number, x2: number, z2: number): WallSegment => ({ id, x1, z1, x2, z2, thickness: 0.16 });
const furniture = (id: string, minX: number, minZ: number, maxX: number, maxZ: number, height = 2.2): Footprint => ({ id, minX, minZ, maxX, maxZ, height });

// V3 radio-room coordinates. The player capsule is constrained to x=-3..3, z=0..7.4.
export const RELAY_LAYOUT: RelayLayout = {
  units: 'm',
  width: 6,
  depth: 7.4,
  grossArea: 44.4,
  ceilingHeight: 2.95,
  wallThickness: 0.16,
  walls: [
    wall('north', -3, 0, 3, 0),
    wall('west', -3, 0, -3, 7.4),
    wall('east', 3, 0, 3, 7.4),
    wall('south', -3, 7.4, 3, 7.4),
  ],
  shutter: wall('shutter', -0.78, 5.94, 0.78, 5.94),
  furniture: [
    furniture('radio-desk', -1.6, 0.2, 1.6, 1.1, 0.92),
    furniture('chair', -1.22, 1.24, -0.58, 1.9, 0.98),
    furniture('archive', 1.55, 0.05, 2.65, 0.55, 2.2),
    furniture('locker', -2.98, 2.55, -2.35, 4.05, 2.1),
    furniture('breaker-cabinet', 2.72, 3.05, 3.0, 4.35, 2.2),
  ],
  points: {
    radio: { x: -0.9, z: 2.3 },
    stores: { x: -1.8, z: 3.2 },
    pump: { x: 1.8, z: 5.2 },
    breaker: { x: 2.3, z: 3.7 },
    bunk: { x: 1.7, z: 2.2 },
    airlock: { x: 0, z: 5.15 },
    call: { x: 0, z: 4.6 },
  },
};

export const SEATED_POSE = { x: -0.9, z: 1.48, eyeHeight: 1.16, yaw: 0 };

function wallAabb(segment: WallSegment, height: number): Aabb {
  const half = segment.thickness / 2;
  return { id: segment.id, minX: Math.min(segment.x1, segment.x2) - half, minZ: Math.min(segment.z1, segment.z2) - half, maxX: Math.max(segment.x1, segment.x2) + half, maxZ: Math.max(segment.z1, segment.z2) + half, height };
}

export function getCollisionAabbs(shutterOpen: boolean): Aabb[] {
  return [
    ...RELAY_LAYOUT.walls.map((segment) => wallAabb(segment, RELAY_LAYOUT.ceilingHeight)),
    ...RELAY_LAYOUT.furniture.map((item) => ({ ...item, height: item.height ?? 2.2 })),
    ...(shutterOpen ? [] : [wallAabb(RELAY_LAYOUT.shutter, 2.4)]),
  ];
}

function distanceToAabb(point: Point2, box: Aabb): number {
  const dx = Math.max(box.minX - point.x, 0, point.x - box.maxX);
  const dz = Math.max(box.minZ - point.z, 0, point.z - box.maxZ);
  return Math.hypot(dx, dz);
}

export function isPointClear(x: number, z: number, clearance = 0.38, shutterOpen = false): boolean {
  if (x <= -3 || x >= 3 || z <= 0 || z >= 7.4) return false;
  return getCollisionAabbs(shutterOpen).every((box) => distanceToAabb({ x, z }, box) >= clearance);
}

export function findGridPath(start: Point2, end: Point2, shutterOpen: boolean, clearance = 0.38): Point2[] | null {
  const toGrid = (point: Point2) => ({ x: Math.round(point.x * 10), z: Math.round(point.z * 10) });
  const fromGrid = (point: { x: number; z: number }) => ({ x: point.x / 10, z: point.z / 10 });
  const origin = toGrid(start), target = toGrid(end);
  const key = (point: { x: number; z: number }) => `${point.x},${point.z}`;
  const queue = [origin];
  const previous = new Map<string, { x: number; z: number } | null>([[key(origin), null]]);
  const boxes = getCollisionAabbs(shutterOpen);
  while (queue.length) {
    const current = queue.shift()!;
    if (current.x === target.x && current.z === target.z) {
      const path: Point2[] = [];
      let cursor: { x: number; z: number } | null = current;
      while (cursor) { path.push(fromGrid(cursor)); cursor = previous.get(key(cursor)) ?? null; }
      return path.reverse();
    }
    for (const next of [{ x: current.x + 1, z: current.z }, { x: current.x - 1, z: current.z }, { x: current.x, z: current.z + 1 }, { x: current.x, z: current.z - 1 }]) {
      if (previous.has(key(next))) continue;
      const point = fromGrid(next);
      if (point.x <= -3 || point.x >= 3 || point.z <= 0 || point.z >= 7.4) continue;
      if (!boxes.every((box) => distanceToAabb(point, box) >= clearance)) continue;
      previous.set(key(next), current);
      queue.push(next);
    }
  }
  return null;
}
