import * as THREE from 'three';
import { RELAY_LAYOUT, getCollisionAabbs } from './layout.js';
import { createRelayMaterials } from './materials.js';
import { buildArchitecture } from './architecture.js';
import { buildRelayProps } from './props.js';
import { buildWorkstation } from './Workstation.js';
import { buildExterior } from './Exterior.js';
import { RelayDisplays } from './Displays.js';
import type { RelayDisplayState } from './Displays.js';
import { LightingRig } from './LightingRig.js';
import { mergeMeshesByMaterial } from './mergeStatic.js';

export interface RelaySceneBuild {
  scene: THREE.Scene;
  shutter: THREE.Mesh;
  occluders: THREE.Object3D[];
  interactives: THREE.Object3D[];
  setShutterOpen: (open: boolean) => void;
  setBreakerOn: (on: boolean) => void;
  isShutterClear: () => boolean;
  update: (dt: number, elapsed: number, state: RelayDisplayState) => void;
  dispose: () => void;
}

export function buildBlockoutScene(): RelaySceneBuild {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050705);
  scene.fog = new THREE.FogExp2(0x050705, 0.028);
  const ambient = new THREE.HemisphereLight(0x6b8175, 0x171b12, 0.16);
  scene.add(ambient);

  const materials = createRelayMaterials();
  const architecture = buildArchitecture(materials);
  const props = buildRelayProps(materials);
  const displays = new RelayDisplays();
  const workstation = buildWorkstation(materials, displays);
  const exterior = buildExterior();
  const mergedGeometries: THREE.BufferGeometry[] = [];
  const batch = (root: THREE.Object3D, excluded: THREE.Object3D[] = []) => {
    const meshes = mergeMeshesByMaterial(root, excluded);
    for (const mesh of meshes) mergedGeometries.push(mesh.geometry);
    return meshes;
  };
  const collectMeshes = (root: THREE.Object3D) => {
    const meshes: THREE.Mesh[] = [];
    root.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object);
    });
    return meshes;
  };

  batch(architecture.group);
  architecture.occluders.splice(0, architecture.occluders.length, ...collectMeshes(architecture.group));
  const breaker = props.interactives.find((item) => item.userData.interactionId === 'breaker');
  for (const root of props.interactives) batch(root, root === breaker ? [props.breakerHandle] : []);
  batch(props.group, props.interactives);
  props.occluders.splice(0, props.occluders.length, ...collectMeshes(props.group));
  for (const root of workstation.interactives) batch(root);
  batch(workstation.group, workstation.interactives);
  workstation.occluders.splice(0, workstation.occluders.length, ...collectMeshes(workstation.group));
  scene.add(architecture.group, props.group, workstation.group, exterior.group);

  const furnitureBoxes = getCollisionAabbs(false).filter((item) => RELAY_LAYOUT.furniture.some((piece) => piece.id === item.id));
  const furnitureGeometries: THREE.BufferGeometry[] = [];
  const furnitureOccluders: THREE.Object3D[] = [];
  const coveredFurniture = new Set(['radio-desk', 'pump-casing', 'relay-cabinet']);
  for (const item of furnitureBoxes) {
    if (coveredFurniture.has(item.id)) continue;
    const geometry = new THREE.BoxGeometry(item.maxX - item.minX, item.height, item.maxZ - item.minZ);
    furnitureGeometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, materials.steel);
    mesh.name = item.id;
    mesh.position.set((item.minX + item.maxX) / 2, item.height / 2, (item.minZ + item.maxZ) / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    furnitureOccluders.push(mesh);
  }

  const shutterBox = getCollisionAabbs(false).find((item) => item.id === 'shutter')!;
  const shutterGeometry = new THREE.BoxGeometry(shutterBox.maxX - shutterBox.minX, shutterBox.height, shutterBox.maxZ - shutterBox.minZ);
  const shutter = new THREE.Mesh(shutterGeometry, materials.yellow);
  shutter.name = 'shutter';
  shutter.position.set((shutterBox.minX + shutterBox.maxX) / 2, shutterBox.height / 2, (shutterBox.minZ + shutterBox.maxZ) / 2);
  shutter.castShadow = true;
  shutter.receiveShadow = true;
  scene.add(shutter);

  const fixtureMaterial = new THREE.MeshStandardMaterial({ color: 0xc7d4b8, emissive: 0x9fbd8b, emissiveIntensity: 1.2, roughness: 0.4 });
  const fixtureGeometries: THREE.BufferGeometry[] = [];
  const overheadLights: THREE.PointLight[] = [];
  for (const [x, z] of [[3, 1.6], [6, 4.8], [7.5, 1.5], [2, 7.5], [6, 7.6], [10.5, 7.5]]) {
    const geometry = new THREE.BoxGeometry(1.1, 0.06, 0.22);
    fixtureGeometries.push(geometry);
    const fixture = new THREE.Mesh(geometry, fixtureMaterial);
    fixture.position.set(x, 2.62, z);
    scene.add(fixture);
    if (x === 3 || x === 6 || x === 10.5) {
      const light = new THREE.PointLight(0xc7d8b8, 14, 7, 2);
      light.position.set(x, 2.45, z);
      scene.add(light);
      overheadLights.push(light);
    }
  }

  const emergencyLights: THREE.PointLight[] = [];
  const emergencyFixtureMaterial = new THREE.MeshBasicMaterial({ color: 0x7a2e22, toneMapped: false });
  for (const [x, z] of [[5.2, 5.8], [7.3, 5.3], [10.7, 6.5]]) {
    const light = new THREE.PointLight(0xc65543, 0, 5, 2);
    light.position.set(x, 2.2, z);
    scene.add(light);
    emergencyLights.push(light);
    const geometry = new THREE.BoxGeometry(0.18, 0.08, 0.08);
    fixtureGeometries.push(geometry);
    const fixture = new THREE.Mesh(geometry, emergencyFixtureMaterial);
    fixture.position.copy(light.position);
    scene.add(fixture);
  }

  const bunkLight = new THREE.PointLight(0xe0aa62, 0, 5, 2);
  bunkLight.position.set(7.4, 1.7, 1.4);
  scene.add(bunkLight);

  const crtGlow = new THREE.PointLight(0x86c968, 3.5, 3.2, 2);
  crtGlow.position.set(2.4, 1.35, 1.0);
  scene.add(crtGlow);

  const lighting = new LightingRig({
    overhead: overheadLights,
    desk: [workstation.lampLight],
    emergency: emergencyLights,
    bunk: bunkLight,
    exterior: exterior.light,
  });

  let shutterOpen = false;
  let displayAccumulator = 0;
  const initialState: RelayDisplayState = {
    power: 'normal',
    frequency: 121.525,
    signal: 0.72,
    shutterOpen: false,
    radioActive: false,
    channel: '02',
  };
  displays.update(initialState);

  return {
    scene,
    shutter,
    occluders: [...architecture.occluders, ...furnitureOccluders, ...workstation.occluders, ...props.occluders],
    interactives: [...workstation.interactives, ...props.interactives],
    setShutterOpen(open: boolean) {
      shutterOpen = open;
    },
    setBreakerOn(on: boolean) {
      props.setBreakerOn(on);
    },
    isShutterClear() {
      return shutter.position.y - shutterBox.height / 2 >= 1.8;
    },
    update(dt: number, elapsed: number, state: RelayDisplayState) {
      lighting.setPower(state.power);
      lighting.update(dt);
      exterior.update(dt, elapsed);
      const targetY = shutterOpen ? shutterBox.height + 1.9 : shutterBox.height / 2;
      shutter.position.y += (targetY - shutter.position.y) * Math.min(1, dt * 2.4);
      displayAccumulator += dt;
      if (displayAccumulator >= 0.2) {
        displayAccumulator = 0;
        displays.update({ ...state, shutterOpen });
      }
      fixtureMaterial.emissiveIntensity = state.power === 'failed' ? 0.05 : state.power === 'emergency' ? 0.25 : 1.2;
      crtGlow.intensity = state.power === 'failed' ? 0.4 : 3.5;
      ambient.intensity = state.power === 'failed' ? 0.025 : state.power === 'emergency' ? 0.055 : 0.16;
    },
    dispose() {
      architecture.dispose();
      props.dispose();
      workstation.dispose();
      exterior.dispose();
      displays.dispose();
      materials.dispose();
      for (const geometry of furnitureGeometries) geometry.dispose();
      for (const geometry of fixtureGeometries) geometry.dispose();
      shutterGeometry.dispose();
      for (const geometry of mergedGeometries) geometry.dispose();
      fixtureMaterial.dispose();
      emergencyFixtureMaterial.dispose();
      scene.clear();
    },
  };
}
