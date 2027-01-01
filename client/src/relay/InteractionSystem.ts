import * as THREE from 'three';

export interface InteractionTarget {
  id: string;
  label: string;
  object: THREE.Object3D;
  distance: number;
  point: THREE.Vector3;
}

interface InteractiveRoot {
  id: string;
  label: string;
  object: THREE.Object3D;
}

function isDescendant(object: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current === ancestor) return true;
    current = current.parent;
  }
  return false;
}

function interactionRoot(object: THREE.Object3D): InteractiveRoot | null {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (typeof current.userData.interactionId === 'string') {
      return {
        id: current.userData.interactionId,
        label: typeof current.userData.interactionLabel === 'string' ? current.userData.interactionLabel : current.userData.interactionId,
        object: current,
      };
    }
    current = current.parent;
  }
  return null;
}

export class InteractionSystem {
  private readonly raycaster = new THREE.Raycaster();
  private readonly center = new THREE.Vector2(0, 0);
  private readonly targets: THREE.Object3D[];
  private target: InteractionTarget | null = null;

  constructor(
    private readonly camera: THREE.Camera,
    interactives: THREE.Object3D[],
    occluders: THREE.Object3D[],
    private readonly maxDistance = 1.5,
  ) {
    this.targets = [...occluders];
    for (const interactive of interactives) {
      const covered = this.targets.some((target) => isDescendant(interactive, target) || isDescendant(target, interactive));
      if (!covered) this.targets.push(interactive);
    }
  }

  update(): InteractionTarget | null {
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.center, this.camera);
    this.raycaster.far = this.maxDistance;
    const hits = this.raycaster.intersectObjects(this.targets, true);
    const first = hits[0];
    if (!first) {
      this.target = null;
      return null;
    }
    const root = interactionRoot(first.object);
    if (!root) {
      this.target = null;
      return null;
    }
    this.target = {
      id: root.id,
      label: root.label,
      object: root.object,
      distance: first.distance,
      point: first.point.clone(),
    };
    return this.target;
  }

  getTarget(): InteractionTarget | null {
    return this.target;
  }
}
