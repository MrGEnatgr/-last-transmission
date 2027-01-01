import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function isDescendant(object: THREE.Object3D, ancestor: THREE.Object3D): boolean {
  let current: THREE.Object3D | null = object;
  while (current) {
    if (current === ancestor) return true;
    current = current.parent;
  }
  return false;
}

export function mergeMeshesByMaterial(root: THREE.Object3D, excluded: THREE.Object3D[] = []): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const inverseRoot = root.matrixWorld.clone().invert();
  const groups = new Map<THREE.Material, { geometries: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object === root) return;
    if (Array.isArray(object.material)) return;
    if (excluded.some((ancestor) => isDescendant(object, ancestor))) return;
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    const relativeMatrix = new THREE.Matrix4().multiplyMatrices(inverseRoot, object.matrixWorld);
    geometry.applyMatrix4(relativeMatrix);
    const group = groups.get(object.material) ?? { geometries: [], meshes: [] };
    group.geometries.push(geometry);
    group.meshes.push(object);
    groups.set(object.material, group);
  });

  const mergedMeshes: THREE.Mesh[] = [];
  for (const [material, group] of groups) {
    if (group.geometries.length === 0) continue;
    const merged = mergeGeometries(group.geometries, false);
    for (const geometry of group.geometries) geometry.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = `${root.name || 'static'}-batch`;
    mesh.castShadow = group.meshes.some((item) => item.castShadow);
    mesh.receiveShadow = group.meshes.some((item) => item.receiveShadow);
    root.add(mesh);
    mergedMeshes.push(mesh);
    for (const original of group.meshes) original.removeFromParent();
  }
  return mergedMeshes;
}
