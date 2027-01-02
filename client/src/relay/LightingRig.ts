import * as THREE from 'three';
import type { RelayPowerState } from './Displays.js';

export interface LightingRigLights {
  overhead: THREE.Light | THREE.Light[];
  desk: THREE.Light | THREE.Light[];
  emergency: THREE.Light | THREE.Light[];
  bunk: THREE.Light | THREE.Light[];
  exterior: THREE.Light | THREE.Light[];
}

interface LightTarget {
  light: THREE.Light;
  normal: number;
  unstable: number;
  brownout: number;
  blackout: number;
  failed: number;
  emergency: number;
  restored: number;
  delay: number;
}

export class LightingRig {
  private state: RelayPowerState = 'normal';
  private elapsed = 0;
  private restoreStartedAt = 0;
  private readonly targets: LightTarget[];

  constructor(lights: LightingRigLights) {
    const expand = (value: THREE.Light | THREE.Light[]) => Array.isArray(value) ? value : [value];
    this.targets = [
      ...expand(lights.overhead).map((light) => ({ light, normal: 16, unstable: 11, brownout: 4, blackout: 0, failed: 0, emergency: 0, restored: 18, delay: 0 })),
      ...expand(lights.desk).map((light) => ({ light, normal: 14, unstable: 10, brownout: 5, blackout: 0, failed: 0, emergency: 0, restored: 15, delay: 0.8 })),
      ...expand(lights.emergency).map((light) => ({ light, normal: 0, unstable: 0, brownout: 0, blackout: 2, failed: 5, emergency: 7, restored: 0, delay: 0 })),
      ...expand(lights.bunk).map((light) => ({ light, normal: 0, unstable: 0, brownout: 0, blackout: 0, failed: 0, emergency: 0, restored: 9, delay: 1.8 })),
      ...expand(lights.exterior).map((light) => ({ light, normal: 0.65, unstable: 0.7, brownout: 0.75, blackout: 0.8, failed: 0.8, emergency: 0.7, restored: 0.65, delay: 0 })),
    ];
  }

  setPower(state: RelayPowerState): void {
    if (state === 'restored' && this.state !== 'restored') this.restoreStartedAt = this.elapsed;
    this.state = state;
  }

  update(dt: number): void {
    this.elapsed += dt;
    for (const target of this.targets) {
      let intensity = target[this.state];
      if (this.state === 'restored' && this.elapsed - this.restoreStartedAt < target.delay) intensity = 0;
      if (this.state === 'emergency' && target.normal === 16) {
        intensity *= Math.sin(this.elapsed * 17) > 0.82 ? 0.25 : 1;
      }
      target.light.intensity += (intensity - target.light.intensity) * Math.min(1, dt * 4.5);
    }
  }
}
