import * as THREE from 'three';
import { RELAY_LAYOUT, getCollisionAabbs } from './layout.js';
import type { RelayMaterials } from './materials.js';
import { createLabelPlane } from './labels.js';

export interface ArchitectureBuild {
  group: THREE.Group;
  occluders: THREE.Object3D[];
  dispose: () => void;
}

export function buildArchitecture(materials: RelayMaterials): ArchitectureBuild {
  const group = new THREE.Group();
  group.name = 'relay-architecture';
  const geometries: THREE.BufferGeometry[] = [];
  const createdMaterials: THREE.Material[] = [];
  const createdTextures: THREE.Texture[] = [];
  const occluders: THREE.Object3D[] = [];

  const addBox = (
    id: string,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    collidable = false,
  ) => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (collidable) occluders.push(mesh);
    return mesh;
  };
  const addCylinder = (
    id: string,
    radius: number,
    length: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    axis: 'x' | 'y' | 'z' = 'y',
  ) => {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 16);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const addLabel = (text: string, width: number, height: number, x: number, y: number, z: number, rotationY = 0) => {
    const mesh = createLabelPlane(text, width, height, new THREE.Vector3(x, y, z), rotationY);
    geometries.push(mesh.geometry);
    const material = mesh.material as THREE.MeshBasicMaterial;
    createdMaterials.push(material);
    if (material.map) createdTextures.push(material.map);
    group.add(mesh);
    return mesh;
  };

  addBox('floor', RELAY_LAYOUT.width, 0.12, RELAY_LAYOUT.depth, 6, -0.06, 4.5, materials.floor, true);
  addBox('ceiling', RELAY_LAYOUT.width, 0.12, RELAY_LAYOUT.depth, 6, RELAY_LAYOUT.ceilingHeight + 0.06, 4.5, materials.ceiling, true);

  const boxes = getCollisionAabbs(false);
  for (const item of boxes) {
    if (item.id === 'shutter' || item.id === 'north') continue;
    const isFurniture = RELAY_LAYOUT.furniture.some((piece) => piece.id === item.id);
    if (isFurniture) continue;
    addBox(item.id, item.maxX - item.minX, item.height, item.maxZ - item.minZ, (item.minX + item.maxX) / 2, item.height / 2, (item.minZ + item.maxZ) / 2, materials.wall, true);
  }

  addBox('north-left', 1.2, RELAY_LAYOUT.ceilingHeight, 0.16, 0.6, RELAY_LAYOUT.ceilingHeight / 2, 0, materials.wall, true);
  addBox('north-right', 7, RELAY_LAYOUT.ceilingHeight, 0.16, 8.5, RELAY_LAYOUT.ceilingHeight / 2, 0, materials.wall, true);
  addBox('north-below-window', 3.8, 1.1, 0.16, 3.1, 0.55, 0, materials.wall, true);
  addBox('north-above-window', 3.8, 0.55, 0.16, 3.1, 2.475, 0, materials.wall, true);

  for (const segment of RELAY_LAYOUT.walls) {
    if (segment.id === 'north') continue;
    const horizontal = segment.z1 === segment.z2;
    const length = horizontal ? Math.abs(segment.x2 - segment.x1) : Math.abs(segment.z2 - segment.z1);
    if (length < 0.5) continue;
    const x = (segment.x1 + segment.x2) / 2;
    const z = (segment.z1 + segment.z2) / 2;
    addBox(
      `${segment.id}-lower-panel`,
      horizontal ? length : 0.035,
      1.05,
      horizontal ? 0.035 : length,
      x + (horizontal ? 0 : 0.095),
      0.525,
      z + (horizontal ? 0.095 : 0),
      materials.wallLower,
    );
    addBox(
      `${segment.id}-baseboard`,
      horizontal ? length : 0.05,
      0.14,
      horizontal ? 0.05 : length,
      x + (horizontal ? 0 : 0.1),
      0.07,
      z + (horizontal ? 0.1 : 0),
      materials.darkSteel,
    );
  }

  const doorways = [
    { x: 3.0, z: 4, width: 1.6, axis: 'x' },
    { x: 6.9, z: 4, width: 1.2, axis: 'x' },
    { x: 9.9, z: 4, width: 1.2, axis: 'x' },
    { x: 1.4, z: 6, width: 1.2, axis: 'x' },
    { x: 5.15, z: 6, width: 2.3, axis: 'x' },
    { x: 9.4, z: 6, width: 1.2, axis: 'x' },
    { x: 8, z: 7.5, width: 2.4, axis: 'z' },
  ];
  for (const doorway of doorways) {
    const alongX = doorway.axis === 'x';
    for (const side of [-1, 1]) {
      addBox(
        'door-jamb',
        0.12,
        2.25,
        0.12,
        doorway.x + (alongX ? side * doorway.width / 2 : 0),
        1.125,
        doorway.z + (alongX ? 0 : side * doorway.width / 2),
        materials.darkSteel,
      );
    }
    addBox(
      'door-header',
      alongX ? doorway.width + 0.12 : 0.12,
      0.16,
      alongX ? 0.12 : doorway.width + 0.12,
      doorway.x + (alongX ? doorway.width / 2 : 0),
      2.22,
      doorway.z + (alongX ? 0 : doorway.width / 2),
      materials.darkSteel,
    );
    addBox(
      'floor-threshold',
      alongX ? doorway.width : 0.28,
      0.025,
      alongX ? 0.28 : doorway.width,
      doorway.x + (alongX ? doorway.width / 2 : 0),
      0.012,
      doorway.z + (alongX ? 0 : doorway.width / 2),
      materials.aluminium,
    );
  }

  for (const [x, z] of [[0.2, 0.2], [5.8, 0.2], [11.8, 0.2], [0.2, 8.8], [11.8, 8.8], [4.1, 5.9], [7.9, 5.9]]) {
    addBox('structural-support', 0.16, 2.75, 0.16, x, 1.375, z, materials.darkSteel);
  }

  addBox('spine-lowered-ceiling', 3.6, 0.12, 3.4, 6.2, 2.48, 5.4, materials.ceiling);
  addBox('pump-lowered-ceiling', 3.6, 0.12, 2.6, 6.2, 2.5, 7.6, materials.ceiling);

  addCylinder('pump-pipe-vertical-a', 0.09, 2.2, 5.55, 1.1, 6.35, materials.yellow);
  addCylinder('pump-pipe-vertical-b', 0.07, 2.2, 5.75, 1.1, 6.35, materials.yellow);
  addCylinder('pump-pipe-horizontal', 0.09, 1.4, 6.2, 2.05, 6.35, materials.yellow, 'x');
  const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.07, 8, 16, Math.PI / 2), materials.yellow);
  elbow.position.set(5.55, 2.05, 6.35);
  elbow.rotation.y = Math.PI / 2;
  group.add(elbow);
  geometries.push(elbow.geometry);

  addBox('vent-duct-a', 0.45, 0.35, 3.2, 1.0, 2.45, 2.1, materials.aluminium);
  addBox('vent-duct-b', 0.45, 0.35, 2.4, 10.7, 2.45, 7.2, materials.aluminium);
  for (let index = 0; index < 8; index += 1) {
    addBox('vent-slot', 0.3, 0.02, 0.04, 1.0, 2.27, 0.8 + index * 0.35, materials.darkSteel);
  }

  addLabel('COMMS', 0.8, 0.2, 2.4, 2.35, 4.1, Math.PI);
  addLabel('SPINE', 0.8, 0.2, 6.2, 2.35, 4.1, Math.PI);
  addLabel('BUNKS', 0.8, 0.2, 7.5, 2.35, 4.1, Math.PI);
  addLabel('STORES', 0.8, 0.2, 2.0, 2.35, 6.1, 0);
  addLabel('PUMP', 0.8, 0.2, 5.2, 2.35, 6.1, 0);
  addLabel('ELECTRICAL', 1.1, 0.2, 10.2, 2.35, 6.1, 0);
  addLabel('AIRLOCK // SEALED', 1.3, 0.2, 10.5, 2.35, 4.1, Math.PI);

  return {
    group,
    occluders,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of createdMaterials) material.dispose();
      for (const texture of createdTextures) texture.dispose();
      group.clear();
    },
  };
}
