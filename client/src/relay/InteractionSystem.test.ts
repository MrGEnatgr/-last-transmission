import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { InteractionSystem } from './InteractionSystem.js';

function mesh(name: string, x: number, z: number): THREE.Mesh {
  const result = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  result.name = name;
  result.position.set(x, 0, z);
  return result;
}

describe('InteractionSystem', () => {
  it('selects the nearest visible interactive surface within reach', () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.6, 0);
    camera.lookAt(0, 1.6, -1);
    camera.updateMatrixWorld();
    const target = mesh('radio', 0, -1);
    target.position.y = 1.6;
    target.userData.interactionId = 'radio';
    target.updateMatrixWorld(true);
    const system = new InteractionSystem(camera, [target], []);

    expect(system.update()?.id).toBe('radio');
  });

  it('does not activate through a wall or beyond interaction distance', () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.6, 0);
    camera.lookAt(0, 1.6, -1);
    camera.updateMatrixWorld();
    const target = mesh('radio', 0, -1);
    target.position.y = 1.6;
    target.userData.interactionId = 'radio';
    const wall = mesh('wall', 0, -0.5);
    wall.position.y = 1.6;
    const blocked = new InteractionSystem(camera, [target], [wall]);
    expect(blocked.update()).toBeNull();

    target.position.z = -3;
    const distant = new InteractionSystem(camera, [target], []);
    expect(distant.update()).toBeNull();
  });

  it('resolves an interactive ancestor after its surfaces are batched', () => {
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 1.6, 0);
    camera.lookAt(0, 1.6, -1);
    camera.updateMatrixWorld();
    const root = new THREE.Group();
    root.userData.interactionId = 'radio';
    const batchedSurface = mesh('radio-batch', 0, -1);
    batchedSurface.position.y = 1.6;
    root.add(batchedSurface);
    root.updateMatrixWorld(true);
    const system = new InteractionSystem(camera, [root], [batchedSurface]);

    expect(system.update()?.id).toBe('radio');
  });
});
