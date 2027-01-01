export interface Point2 {
  x: number;
  z: number;
}

export interface WallSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness: number;
}

export interface Footprint {
  id: string;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  height?: number;
}

export interface Aabb extends Footprint {
  height: number;
}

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
  points: {
    radio: Point2;
    stores: Point2;
    pump: Point2;
    breaker: Point2;
    bunk: Point2;
    airlock: Point2;
    call: Point2;
  };
}

const wall = (id: string, x1: number, z1: number, x2: number, z2: number): WallSegment => ({
  id,
  x1,
  z1,
  x2,
  z2,
  thickness: 0.16,
});

const furniture = (id: string, minX: number, minZ: number, maxX: number, maxZ: number, height = 2.2): Footprint => ({
  id,
  minX,
  minZ,
  maxX,
  maxZ,
  height,
});

export const RELAY_LAYOUT: RelayLayout = {
  units: 'm',
  width: 12,
  depth: 9,
  grossArea: 108,
  ceilingHeight: 2.75,
  wallThickness: 0.16,
  walls: [
    wall('north', 0, 0, 12, 0),
    wall('east', 12, 0, 12, 9),
    wall('south', 0, 9, 12, 9),
    wall('west', 0, 0, 0, 9),
    wall('radio-bunk-divider', 6, 0, 6, 4),
    wall('bunk-airlock-divider', 9, 0, 9, 4),
    wall('radio-spine-partition-a', 0, 4, 2.2, 4),
    wall('radio-spine-partition-b', 3.8, 4, 6.9, 4),
    wall('spine-bunk-partition-a', 8.1, 4, 9.9, 4),
    wall('spine-bunk-partition-b', 11.1, 4, 12, 4),
    wall('stores-spine-partition-a', 0, 6, 1.4, 6),
    wall('stores-spine-partition-b', 2.6, 6, 4.0, 6),
    wall('spine-electrical-partition-a', 6.3, 6, 9.4, 6),
    wall('spine-electrical-partition-b', 10.6, 6, 12, 6),
    wall('pump-west', 4, 6, 4, 9),
    wall('pump-east-a', 8, 6, 8, 6.3),
    wall('pump-east-b', 8, 8.7, 8, 9),
  ],
  shutter: wall('shutter', 7, 4, 7, 6),
  furniture: [
    furniture('radio-desk', 1.4, 0.2, 4.6, 1.1, 0.9),
    furniture('radio-side-cabinet', 0.1, 1, 0.55, 3.45, 2.1),
    furniture('bunk-locker', 5.3, 0.6, 5.9, 2.5, 2.1),
    furniture('bunk-frame', 8, 0.2, 8.8, 2.5, 0.65),
    furniture('airlock-cabinet', 9.2, 0.2, 11.8, 0.7, 2.1),
    furniture('stores-cabinet', 0.2, 6.3, 0.85, 8.7, 2.1),
    furniture('stores-crate', 2.9, 7.2, 3.8, 8.8, 1.0),
    furniture('pump-casing', 6.2, 5.9, 6.9, 7.1, 2.1),
    furniture('pump-bench', 4.1, 8.5, 6.9, 8.9, 0.9),
    furniture('relay-cabinet', 11.4, 6.6, 11.95, 8.5, 2.1),
  ],
  points: {
    radio: { x: 3, z: 2 },
    stores: { x: 2, z: 7.5 },
    pump: { x: 5.2, z: 7.8 },
    breaker: { x: 10.6, z: 7.5 },
    bunk: { x: 7.5, z: 2 },
    airlock: { x: 10.5, z: 2 },
    call: { x: 5.2, z: 6.6 },
  },
};

function wallAabb(segment: WallSegment, height: number): Aabb {
  const half = segment.thickness / 2;
  return {
    id: segment.id,
    minX: Math.min(segment.x1, segment.x2) - half,
    minZ: Math.min(segment.z1, segment.z2) - half,
    maxX: Math.max(segment.x1, segment.x2) + half,
    maxZ: Math.max(segment.z1, segment.z2) + half,
    height,
  };
}

export function getCollisionAabbs(shutterOpen: boolean): Aabb[] {
  const wallBoxes = RELAY_LAYOUT.walls.map((segment) => wallAabb(segment, RELAY_LAYOUT.ceilingHeight));
  const furnitureBoxes = RELAY_LAYOUT.furniture.map((item) => ({ ...item, height: item.height ?? 2.2 }));
  return [
    ...wallBoxes,
    ...furnitureBoxes,
    ...(shutterOpen ? [] : [wallAabb(RELAY_LAYOUT.shutter, 2.4)]),
  ];
}

function distanceToAabb(point: Point2, box: Aabb): number {
  const dx = Math.max(box.minX - point.x, 0, point.x - box.maxX);
  const dz = Math.max(box.minZ - point.z, 0, point.z - box.maxZ);
  return Math.hypot(dx, dz);
}

export function isPointClear(x: number, z: number, clearance = 0.38, shutterOpen = false): boolean {
  if (x <= 0 || x >= RELAY_LAYOUT.width || z <= 0 || z >= RELAY_LAYOUT.depth) return false;
  return getCollisionAabbs(shutterOpen).every((box) => distanceToAabb({ x, z }, box) >= clearance);
}

export function findGridPath(start: Point2, end: Point2, shutterOpen: boolean, clearance = 0.38): Point2[] | null {
  const toGrid = (point: Point2) => ({ x: Math.round(point.x * 10), z: Math.round(point.z * 10) });
  const fromGrid = (point: { x: number; z: number }) => ({ x: point.x / 10, z: point.z / 10 });
  const origin = toGrid(start);
  const target = toGrid(end);
  const key = (point: { x: number; z: number }) => `${point.x},${point.z}`;
  const queue = [origin];
  const previous = new Map<string, { x: number; z: number } | null>([[key(origin), null]]);
  const boxes = getCollisionAabbs(shutterOpen);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.x === target.x && current.z === target.z) {
      const path: Point2[] = [];
      let cursor: { x: number; z: number } | null = current;
      while (cursor) {
        path.push(fromGrid(cursor));
        cursor = previous.get(key(cursor)) ?? null;
      }
      return path.reverse();
    }
    for (const next of [
      { x: current.x + 1, z: current.z },
      { x: current.x - 1, z: current.z },
      { x: current.x, z: current.z + 1 },
      { x: current.x, z: current.z - 1 },
    ]) {
      if (previous.has(key(next))) continue;
      const point = fromGrid(next);
      if (point.x <= 0 || point.x >= RELAY_LAYOUT.width || point.z <= 0 || point.z >= RELAY_LAYOUT.depth) continue;
      if (!boxes.every((box) => distanceToAabb(point, box) >= clearance)) continue;
      previous.set(key(next), current);
      queue.push(next);
    }
  }
  return null;
}
