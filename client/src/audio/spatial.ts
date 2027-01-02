export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function distanceGain(
  distance: number,
  refDistance = 1,
  rolloffFactor = 0.65,
): number {
  if (!Number.isFinite(distance)) return 0;
  if (distance <= 0) return 1;
  const reference = Number.isFinite(refDistance) ? Math.max(0.001, refDistance) : 1;
  const rolloff = Number.isFinite(rolloffFactor) ? Math.max(0, rolloffFactor) : 0.65;
  return reference / (reference + Math.max(0, distance - reference) * rolloff);
}

export function occlusionGain(occlusion: number): number {
  return 1 - clamp01(occlusion) * 0.65;
}

export function occlusionCutoff(occlusion: number): number {
  return 12_000 - clamp01(occlusion) * 11_400;
}

export class OneShotGate {
  private readonly activeUntil = new Map<string, number>();

  tryStart(key: string, durationSeconds: number, nowSeconds: number): boolean {
    this.expire(nowSeconds);
    if (this.activeUntil.has(key)) return false;
    const duration = Number.isFinite(durationSeconds) ? Math.max(0, durationSeconds) : 0;
    this.activeUntil.set(key, nowSeconds + duration);
    return true;
  }

  release(key: string): void {
    this.activeUntil.delete(key);
  }

  clear(): void {
    this.activeUntil.clear();
  }

  private expire(nowSeconds: number): void {
    for (const [key, expiresAt] of this.activeUntil) {
      if (expiresAt <= nowSeconds) this.activeUntil.delete(key);
    }
  }
}
