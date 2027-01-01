import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeMeshesByMaterial } from './mergeStatic.js';

describe('mergeMeshesByMaterial', () => {
  it('batches child geometry by material without removing the root', () => {
    const root = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    root.name = 'interactive-root';
    const material = new THREE.MeshBasicMaterial({ color: 0x4488cc });
    const first = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    const second = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    second.position.x = 2;
    root.add(first, second);

    const merged = mergeMeshesByMaterial(root);

    expect(root.parent).toBeNull();
    expect(root.children).toHaveLength(1);
    expect(merged).toHaveLength(1);
    expect(merged[0].geometry.getAttribute('position').count).toBe(72);
  });

  it('preserves excluded animated subtrees', () => {
    const root = new THREE.Group();
    const staticMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    const animated = new THREE.Group();
    const animatedMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), staticMesh.material);
    animated.add(animatedMesh);
    root.add(staticMesh, animated);

    const merged = mergeMeshesByMaterial(root, [animated]);

    expect(merged).toHaveLength(1);
    expect(animated.parent).toBe(root);
    expect(animatedMesh.parent).toBe(animated);
    expect(staticMesh.parent).toBeNull();
  });
});
