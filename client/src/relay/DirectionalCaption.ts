export type DirectionalCaptionLabel = 'NEAR' | 'AHEAD' | 'BEHIND' | 'LEFT' | 'RIGHT';

export function directionalCaption(
  listener: { x: number; z: number },
  source: { x: number; z: number },
  yaw: number,
): DirectionalCaptionLabel {
  const dx = source.x - listener.x;
  const dz = source.z - listener.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.75) return 'NEAR';
  if (distance < 0.001) return 'NEAR';
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const forward = (dx * forwardX + dz * forwardZ) / distance;
  const right = (dx * rightX + dz * rightZ) / distance;
  if (Math.abs(forward) >= Math.abs(right)) return forward >= 0 ? 'AHEAD' : 'BEHIND';
  return right >= 0 ? 'RIGHT' : 'LEFT';
}
