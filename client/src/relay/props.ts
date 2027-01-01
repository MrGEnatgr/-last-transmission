import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { RelayMaterials } from './materials.js';
import { createLabelPlane } from './labels.js';

export interface RelayPropsBuild {
  group: THREE.Group;
  interactives: THREE.Object3D[];
  occluders: THREE.Object3D[];
  breakerHandle: THREE.Group;
  setBreakerOn: (on: boolean) => void;
  dispose: () => void;
}

export function buildRelayProps(materials: RelayMaterials): RelayPropsBuild {
  const group = new THREE.Group();
  group.name = 'relay-props';
  const geometries: THREE.BufferGeometry[] = [];
  const createdMaterials: THREE.Material[] = [];
  const createdTextures: THREE.Texture[] = [];
  const interactives: THREE.Object3D[] = [];
  const occluders: THREE.Object3D[] = [];
  let activeParent: THREE.Object3D = group;

  const rounded = (id: string, width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material, radius = 0.02) => {
    const geometry = new RoundedBoxGeometry(width, height, depth, 2, radius);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    activeParent.add(mesh);
    occluders.push(mesh);
    return mesh;
  };
  const cylinder = (id: string, radius: number, length: number, x: number, y: number, z: number, material: THREE.Material, axis: 'x' | 'y' | 'z' = 'y') => {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 20);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    mesh.castShadow = true;
    activeParent.add(mesh);
    return mesh;
  };
  const label = (text: string, width: number, height: number, x: number, y: number, z: number, rotationY = 0) => {
    const mesh = createLabelPlane(text, width, height, new THREE.Vector3(x, y, z), rotationY);
    geometries.push(mesh.geometry);
    const material = mesh.material as THREE.MeshBasicMaterial;
    createdMaterials.push(material);
    if (material.map) createdTextures.push(material.map);
    activeParent.add(mesh);
    return mesh;
  };
  const interactive = (id: string, text: string, object: THREE.Object3D) => {
    object.userData.interactionId = id;
    object.userData.interactionLabel = text;
    interactives.push(object);
  };

  const pump = new THREE.Group();
  pump.name = 'pump-assembly';
  pump.position.set(6.55, 0, 6.5);
  group.add(pump);
  activeParent = pump;
  rounded('pump-casing', 0.7, 2.1, 1.2, 0, 1.05, 0, materials.darkSteel, 0.06);
  rounded('pump-door', 0.52, 1.5, 0.04, 0, 1.05, 0.62, materials.steel, 0.025);
  cylinder('pump-motor', 0.26, 0.7, 0, 0.55, 0.75, materials.yellow, 'z');
  cylinder('pump-gauge-rim', 0.12, 0.04, 0, 1.55, 0.66, materials.aluminium, 'z');
  const gauge = cylinder('pump-gauge', 0.095, 0.045, 0, 1.55, 0.69, materials.paper, 'z');
  gauge.rotation.x = Math.PI / 2;
  const needle = rounded('pump-needle', 0.012, 0.11, 0.01, 0.02, 1.58, 0.72, materials.red, 0.002);
  needle.rotation.z = -0.6;
  for (const x of [-0.22, 0.22]) {
    for (const y of [0.45, 1.65]) cylinder('pump-bolt', 0.025, 0.03, x, y, 0.66, materials.aluminium, 'z');
  }
  label('PUMP 04', 0.42, 0.1, 0, 1.88, 0.66);
  interactive('pump', 'Inspect pump housing', pump);
  activeParent = group;

  const breaker = new THREE.Group();
  breaker.name = 'relay-breaker';
  breaker.position.set(11.38, 0, 7.55);
  group.add(breaker);
  activeParent = breaker;
  rounded('breaker-door', 0.05, 1.8, 1.55, 0, 1.05, 0, materials.steel, 0.02);
  rounded('breaker-inset', 0.025, 1.25, 0.9, -0.035, 1.1, 0, materials.darkSteel, 0.015);
  const breakerHandle = new THREE.Group();
  breakerHandle.name = 'breaker-handle';
  breakerHandle.position.set(-0.08, 1.05, 0);
  breaker.add(breakerHandle);
  activeParent = breakerHandle;
  cylinder('breaker-pivot', 0.08, 0.08, 0, 0, 0, materials.aluminium, 'x');
  rounded('breaker-lever', 0.08, 0.42, 0.1, -0.03, 0.18, 0, materials.red, 0.025);
  activeParent = breaker;
  label('RELAY FEED', 0.7, 0.14, -0.055, 1.75, 0, -Math.PI / 2);
  label('RESET', 0.35, 0.1, -0.06, 0.55, 0, -Math.PI / 2);
  interactive('breaker', 'Reset relay breaker', breaker);
  activeParent = group;

  const phone = new THREE.Group();
  phone.name = 'bunk-handset';
  phone.position.set(7.25, 0.92, 1.75);
  group.add(phone);
  activeParent = phone;
  rounded('phone-base', 0.34, 0.12, 0.26, 0, 0, 0, materials.darkSteel, 0.035);
  const receiver = rounded('phone-receiver', 0.3, 0.07, 0.08, 0, 0.11, 0, materials.rubber, 0.03);
  receiver.rotation.z = 0.08;
  for (const x of [-0.13, 0.13]) cylinder('phone-ear', 0.055, 0.06, x, 0.13, 0, materials.rubber, 'x');
  label('BUNK', 0.22, 0.06, 0, 0.02, 0.135);
  interactive('bunk-phone', 'Answer bunk-room telephone', phone);
  activeParent = group;

  const airlock = new THREE.Group();
  airlock.name = 'sealed-airlock';
  airlock.position.set(11.9, 0, 2.0);
  group.add(airlock);
  activeParent = airlock;
  rounded('airlock-door', 0.12, 2.25, 1.55, 0, 1.125, 0, materials.darkSteel, 0.035);
  cylinder('airlock-wheel', 0.28, 0.07, -0.1, 1.15, 0, materials.aluminium, 'x');
  for (let index = 0; index < 4; index += 1) {
    const spoke = rounded('airlock-spoke', 0.04, 0.5, 0.04, -0.15, 1.15, 0, materials.aluminium, 0.01);
    spoke.rotation.x = index * Math.PI / 4;
  }
  label('EXTERIOR // SEALED', 0.9, 0.16, -0.14, 1.85, 0, -Math.PI / 2);
  interactive('airlock', 'Inspect sealed airlock', airlock);
  activeParent = group;

  const stores = new THREE.Group();
  stores.name = 'storage-racks';
  stores.position.set(1.65, 0, 7.55);
  group.add(stores);
  activeParent = stores;
  for (const x of [-0.45, 0.45]) {
    for (const z of [-0.55, 0.55]) rounded('store-post', 0.06, 2.1, 0.06, x, 1.05, z, materials.steel, 0.008);
  }
  for (const y of [0.25, 0.85, 1.45, 2.0]) rounded('store-shelf', 1.0, 0.05, 1.2, 0, y, 0, materials.steel, 0.008);
  for (let index = 0; index < 5; index += 1) {
    const crate = rounded('store-crate', 0.34, 0.28, 0.4, -0.25 + (index % 2) * 0.5, 0.43 + Math.floor(index / 2) * 0.58, -0.25 + (index % 3) * 0.25, materials.laminate, 0.015);
    crate.rotation.y = (index % 2) * 0.08;
  }
  interactive('stores', 'Search storage shelves', stores);
  activeParent = group;

  return {
    group,
    interactives,
    occluders,
    breakerHandle,
    setBreakerOn(on: boolean) {
      breakerHandle.rotation.x = on ? -0.55 : 0.45;
    },
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of createdMaterials) material.dispose();
      for (const texture of createdTextures) texture.dispose();
      group.clear();
    },
  };
}
