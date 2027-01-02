import type { Aabb, RelayLayout } from './layout.js';
import { getCollisionAabbs } from './layout.js';

export interface CapsulePosition {
  x: number;
  z: number;
}

export interface CapsuleMoveResult extends CapsulePosition {
  collided: boolean;
}

export interface CollisionWorld {
  aabbs: Aabb[];
  width: number;
  depth: number;
  minX?: number;
  minZ?: number;
}

export function createCollisionWorld(layout: RelayLayout, shutterOpen: boolean): CollisionWorld {
  return {
    aabbs: getCollisionAabbs(shutterOpen),
    width: layout.width,
    depth: layout.depth,
    minX: -layout.width / 2,
    minZ: 0,
  };
}

function circleIntersectsAabb(x: number, z: number, radius: number, box: Aabb): boolean {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

function collides(world: CollisionWorld, x: number, z: number, radius: number): boolean {
  const minX = world.minX ?? 0;
  const minZ = world.minZ ?? 0;
  if (x < minX + radius || x > minX + world.width - radius || z < minZ + radius || z > minZ + world.depth - radius) return true;
  return world.aabbs.some((box) => circleIntersectsAabb(x, z, radius, box));
}

export function moveCapsule(
  world: CollisionWorld,
  position: CapsulePosition,
  deltaX: number,
  deltaZ: number,
  radius: number,
): CapsuleMoveResult {
  const distance = Math.hypot(deltaX, deltaZ);
  const substeps = Math.max(1, Math.ceil(distance / Math.max(0.05, radius * 0.5)));
  const stepX = deltaX / substeps;
  const stepZ = deltaZ / substeps;
  let x = position.x;
  let z = position.z;
  let collided = false;

  for (let index = 0; index < substeps; index += 1) {
    const nextX = x + stepX;
    if (!collides(world, nextX, z, radius)) x = nextX;
    else collided = true;

    const nextZ = z + stepZ;
    if (!collides(world, x, nextZ, radius)) z = nextZ;
    else collided = true;
  }

  return { x, z, collided };
}
