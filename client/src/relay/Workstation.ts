import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { RelayMaterials } from './materials.js';
import type { RelayDisplays } from './Displays.js';

export interface WorkstationBuild {
  group: THREE.Group;
  interactives: THREE.Object3D[];
  occluders: THREE.Object3D[];
  lampLight: THREE.PointLight;
  dispose: () => void;
}

function labelTexture(text: string, foreground = '#b9c8a8', background = '#1a2016'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable.');
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = foreground;
  context.font = 'bold 42px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildWorkstation(materials: RelayMaterials, displays: RelayDisplays): WorkstationBuild {
  const group = new THREE.Group();
  group.name = 'relay-workstation';
  group.position.set(3, 0, 0.65);
  const geometries: THREE.BufferGeometry[] = [];
  const createdMaterials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactives: THREE.Object3D[] = [];
  const occluders: THREE.Object3D[] = [];
  let activeParent: THREE.Object3D = group;

  const trackGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.push(geometry);
    return geometry;
  };
  const trackMaterial = <T extends THREE.Material>(material: T): T => {
    createdMaterials.push(material);
    return material;
  };
  const rounded = (
    id: string,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    radius = 0.025,
  ) => {
    const mesh = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(width, height, depth, 2, radius)), material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    activeParent.add(mesh);
    occluders.push(mesh);
    return mesh;
  };
  const cylinder = (
    id: string,
    radius: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    axis: 'x' | 'y' | 'z' = 'y',
  ) => {
    const mesh = new THREE.Mesh(trackGeometry(new THREE.CylinderGeometry(radius, radius, depth, 20)), material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    mesh.castShadow = true;
    activeParent.add(mesh);
    return mesh;
  };
  const screen = (id: string, width: number, height: number, x: number, y: number, z: number, texture: THREE.Texture) => {
    const material = trackMaterial(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    const mesh = new THREE.Mesh(trackGeometry(new THREE.PlaneGeometry(width, height)), material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    activeParent.add(mesh);
    return mesh;
  };
  const label = (text: string, width: number, height: number, x: number, y: number, z: number) => {
    const texture = labelTexture(text);
    textures.push(texture);
    return screen(`label-${text}`, width, height, x, y, z, texture);
  };
  const cable = (points: THREE.Vector3[], radius = 0.012) => {
    const curve = new THREE.CatmullRomCurve3(points);
    const mesh = new THREE.Mesh(trackGeometry(new THREE.TubeGeometry(curve, 24, radius, 6, false)), materials.rubber);
    mesh.castShadow = true;
    activeParent.add(mesh);
    return mesh;
  };
  const interactive = (id: string, text: string, object: THREE.Object3D) => {
    object.userData.interactionId = id;
    object.userData.interactionLabel = text;
    interactives.push(object);
  };

  rounded('desk-top', 3.2, 0.09, 0.9, 0, 0.9, 0, materials.laminate, 0.035);
  rounded('desk-raised-lip', 3.2, 0.12, 0.08, 0, 0.99, -0.41, materials.darkSteel, 0.015);
  for (const x of [-1.45, 1.45]) {
    for (const z of [-0.34, 0.34]) rounded('desk-leg', 0.09, 0.86, 0.09, x, 0.43, z, materials.darkSteel, 0.012);
  }
  rounded('desk-modesty-panel', 2.9, 0.55, 0.05, 0, 0.58, -0.38, materials.steel, 0.01);
  label('RELAY 04', 0.7, 0.16, 0, 0.61, -0.345);

  const crt = new THREE.Group();
  crt.name = 'crt-monitor';
  crt.position.set(-0.72, 1.28, -0.12);
  group.add(crt);
  activeParent = crt;
  const crtCase = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.82, 0.68, 0.58, 3, 0.06)), materials.steel);
  crtCase.castShadow = true;
  crt.add(crtCase);
  const crtBezel = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.68, 0.52, 0.04, 2, 0.035)), materials.rubber);
  crtBezel.position.z = 0.305;
  crt.add(crtBezel);
  const crtScreen = new THREE.Mesh(trackGeometry(new THREE.PlaneGeometry(0.58, 0.42)), trackMaterial(new THREE.MeshBasicMaterial({ map: displays.textures[0], toneMapped: false })));
  crtScreen.position.z = 0.33;
  crt.add(crtScreen);
  for (const x of [-0.22, 0.22]) cylinder('crt-foot', 0.035, 0.08, x, -0.37, 0, materials.darkSteel);
  interactive('crt', 'Inspect station display', crt);
  occluders.push(crtCase);
  activeParent = group;

  const radio = new THREE.Group();
  radio.name = 'radio-transceiver';
  radio.position.set(0.62, 1.12, -0.08);
  group.add(radio);
  activeParent = radio;
  const radioCase = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.95, 0.36, 0.48, 2, 0.035)), materials.darkSteel);
  radioCase.castShadow = true;
  radio.add(radioCase);
  const radioFace = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.86, 0.27, 0.025, 2, 0.015)), materials.steel);
  radioFace.position.z = 0.25;
  radio.add(radioFace);
  const radioScreen = new THREE.Mesh(trackGeometry(new THREE.PlaneGeometry(0.34, 0.12)), trackMaterial(new THREE.MeshBasicMaterial({ map: displays.textures[3], toneMapped: false })));
  radioScreen.position.set(-0.18, 0.04, 0.27);
  radio.add(radioScreen);
  for (let index = 0; index < 5; index += 1) {
    const button = cylinder(`channel-${index + 1}`, 0.026, 0.025, -0.32 + index * 0.11, -0.075, 0.28, index === 1 ? materials.green : materials.rubber, 'z');
    button.castShadow = true;
  }
  cylinder('frequency-dial', 0.07, 0.045, 0.29, 0.015, 0.29, materials.aluminium, 'z');
  cylinder('ptt-key', 0.045, 0.035, 0.1, -0.075, 0.29, materials.red, 'z');
  label('VESPER', 0.3, 0.06, 0.25, 0.105, 0.275);
  interactive('radio', 'Operate radio', radio);
  occluders.push(radioCase);
  activeParent = group;

  const microphone = new THREE.Group();
  microphone.name = 'microphone';
  microphone.position.set(0.12, 1.02, 0.25);
  group.add(microphone);
  activeParent = microphone;
  cylinder('mic-base', 0.09, 0.035, 0, 0, 0, materials.darkSteel);
  cylinder('mic-stem', 0.018, 0.22, 0, 0.12, 0, materials.aluminium);
  const micHead = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.11, 0.2, 0.09, 2, 0.035)), materials.rubber);
  micHead.position.set(0, 0.29, 0);
  micHead.rotation.x = -0.25;
  microphone.add(micHead);
  for (let index = 0; index < 4; index += 1) {
    const grille = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(0.08, 0.008, 0.005)), materials.steel);
    grille.position.set(0, 0.25 + index * 0.025, 0.048);
    microphone.add(grille);
  }
  interactive('microphone', 'Use push-to-talk microphone', microphone);
  activeParent = group;

  const scope = new THREE.Group();
  scope.name = 'oscilloscope';
  scope.position.set(-1.27, 1.08, 0.08);
  group.add(scope);
  activeParent = scope;
  const scopeCase = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.58, 0.32, 0.42, 2, 0.03)), materials.steel);
  scopeCase.castShadow = true;
  scope.add(scopeCase);
  const scopeScreen = new THREE.Mesh(trackGeometry(new THREE.PlaneGeometry(0.36, 0.19)), trackMaterial(new THREE.MeshBasicMaterial({ map: displays.textures[1], toneMapped: false })));
  scopeScreen.position.set(-0.06, 0.02, 0.22);
  scope.add(scopeScreen);
  for (const y of [-0.06, 0.06]) cylinder('scope-knob', 0.028, 0.03, 0.21, y, 0.24, materials.aluminium, 'z');
  interactive('oscilloscope', 'Inspect carrier waveform', scope);
  occluders.push(scopeCase);
  activeParent = group;

  const cctv = new THREE.Group();
  cctv.name = 'cctv-monitor';
  cctv.position.set(1.28, 1.27, -0.18);
  group.add(cctv);
  const cctvCase = new THREE.Mesh(trackGeometry(new RoundedBoxGeometry(0.52, 0.46, 0.38, 2, 0.04)), materials.darkSteel);
  cctvCase.castShadow = true;
  cctv.add(cctvCase);
  const cctvScreen = new THREE.Mesh(trackGeometry(new THREE.PlaneGeometry(0.4, 0.3)), trackMaterial(new THREE.MeshBasicMaterial({ map: displays.textures[2], toneMapped: false })));
  cctvScreen.position.z = 0.2;
  cctv.add(cctvScreen);
  interactive('cctv', 'Inspect corridor camera', cctv);
  occluders.push(cctvCase);

  const keyboard = new THREE.Group();
  keyboard.name = 'keyboard';
  keyboard.position.set(0.05, 0.965, 0.31);
  group.add(keyboard);
  activeParent = keyboard;
  rounded('keyboard-base', 0.72, 0.035, 0.24, 0, 0, 0, materials.darkSteel, 0.015);
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 12; column += 1) {
      rounded('key', 0.042, 0.012, 0.035, -0.32 + column * 0.05, 0.025, -0.08 + row * 0.045, materials.steel, 0.004);
    }
  }
  interactive('keyboard', 'Use keyboard', keyboard);
  activeParent = group;

  const cassette = new THREE.Group();
  cassette.name = 'cassette-recorder';
  cassette.position.set(-1.28, 1.01, -0.28);
  group.add(cassette);
  activeParent = cassette;
  rounded('cassette-case', 0.42, 0.16, 0.28, 0, 0, 0, materials.darkSteel, 0.02);
  const cassetteDoor = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(0.3, 0.1, 0.01)), trackMaterial(new THREE.MeshStandardMaterial({ color: 0x59614f, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.75 })));
  cassetteDoor.position.set(0, 0.01, 0.15);
  cassette.add(cassetteDoor);
  for (const x of [-0.08, 0.08]) cylinder('cassette-reel', 0.035, 0.012, x, 0.01, 0.16, materials.aluminium, 'z');
  interactive('cassette', 'Play recorder', cassette);
  activeParent = group;

  const lamp = new THREE.Group();
  lamp.name = 'desk-lamp';
  lamp.position.set(1.37, 0.96, -0.28);
  group.add(lamp);
  activeParent = lamp;
  cylinder('lamp-base', 0.14, 0.035, 0, 0, 0, materials.darkSteel);
  cylinder('lamp-arm-a', 0.018, 0.48, 0, 0.24, 0, materials.aluminium);
  const arm = cylinder('lamp-arm-b', 0.016, 0.42, -0.16, 0.46, 0, materials.aluminium, 'x');
  arm.rotation.z = -0.6;
  const shade = new THREE.Mesh(trackGeometry(new THREE.ConeGeometry(0.16, 0.2, 20, 1, true)), materials.yellow);
  shade.position.set(-0.31, 0.57, 0);
  shade.rotation.z = 0.35;
  lamp.add(shade);
  const lampLight = new THREE.PointLight(0xffd39a, 14, 5.5, 2);
  lampLight.position.set(-0.31, 0.48, 0);
  lamp.add(lampLight);
  interactive('lamp', 'Toggle desk lamp', lamp);
  activeParent = group;

  const paper = rounded('logbook', 0.28, 0.025, 0.36, -0.35, 0.975, 0.27, materials.paper, 0.008);
  paper.rotation.y = -0.18;
  activeParent = paper;
  for (let index = 0; index < 5; index += 1) {
    const line = new THREE.Mesh(trackGeometry(new THREE.BoxGeometry(0.2, 0.002, 0.006)), materials.darkSteel);
    line.position.set(0, 0.015, -0.09 + index * 0.035);
    paper.add(line);
  }
  interactive('logbook', 'Read operator log', paper);
  activeParent = group;

  const photo = rounded('team-photo', 0.22, 0.18, 0.015, 0.95, 1.01, 0.28, materials.paper, 0.006);
  photo.rotation.x = -0.25;
  const photoImage = new THREE.Mesh(trackGeometry(new THREE.PlaneGeometry(0.18, 0.13)), trackMaterial(new THREE.MeshStandardMaterial({ color: 0x58604e, roughness: 0.9 })));
  photoImage.position.set(0, 0.01, 0.012);
  photo.add(photoImage);
  interactive('photo', 'Inspect research team photograph', photo);

  cable([new THREE.Vector3(-0.7, 1.0, -0.35), new THREE.Vector3(-0.9, 0.95, -0.5), new THREE.Vector3(-1.5, 0.7, -0.45)]);
  cable([new THREE.Vector3(0.6, 1.0, -0.32), new THREE.Vector3(0.9, 0.92, -0.48), new THREE.Vector3(1.5, 0.72, -0.42)], 0.014);
  cable([new THREE.Vector3(0.1, 1.0, 0.25), new THREE.Vector3(0.4, 0.96, 0.42), new THREE.Vector3(0.75, 0.92, 0.38)], 0.009);

  return {
    group,
    interactives,
    occluders,
    lampLight,
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of createdMaterials) material.dispose();
      for (const texture of textures) texture.dispose();
      group.clear();
    },
  };
}
