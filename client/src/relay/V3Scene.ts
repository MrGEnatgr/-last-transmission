import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { dress } from './v3/environment.mjs';
import { bindWindow } from './v3/bindWindow.mjs';
import { bindDoor } from './v3/bindDoor.mjs';
import { bindKeyboard } from './v3/bindKeyboard.mjs';
import { bindLamp } from './v3/bindLamp.mjs';
import { bindBreaker } from './v3/bindBreaker.mjs';
import { bindBulkhead } from './v3/bindBulkhead.mjs';
import { bindFlashlight } from './v3/bindFlashlight.mjs';
import { bindCRT } from './v3/bindCRT.js';
import { bindRadio } from './v3/bindRadio.mjs';
import { CircuitPanel, CIRCUIT_ORDER } from './CircuitPanel.js';
import type { CircuitId, CircuitState } from './CircuitPanel.js';
import type { RelayDisplayState } from './Displays.js';
import { EnvironmentalDynamics } from './EnvironmentalDynamics.js';
import type { EnvironmentalSample } from './EnvironmentalDynamics.js';

export interface V3SceneBuild {
  scene: THREE.Scene;
  occluders: THREE.Object3D[];
  interactives: THREE.Object3D[];
  setShutterOpen: (open: boolean) => void;
  setBreakerOn: (on: boolean) => void;
  isShutterClear: () => boolean;
  setCircuit: (id: CircuitId, state: CircuitState) => void;
  setBreakerOpen: (open: boolean) => void;
  isBreakerOpen: () => boolean;
  setFlashlight: (on: boolean) => void;
  setSeated: (seated: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setFlashingReduction: (reduced: boolean) => void;
  getEnvironmentalSample: () => EnvironmentalSample;
  setWindowPresence: (active: boolean) => void;
  setChairShift: (active: boolean) => void;
  setRadioException: (active: boolean) => void;
  setQuality: (quality: 'low' | 'medium' | 'high') => void;
  resize: (width: number, height: number) => void;
  update: (dt: number, elapsed: number, state: RelayDisplayState) => void;
  render: () => void;
  dispose: () => void;
}

const FILES: Record<string, string> = {
  Fixture: 'Relay04-Fixture.glb', Internals: 'Relay04-Internals.glb',
  Window: 'Relay04-Window.glb', Exterior: 'Relay04-Exterior.glb', Lamp: 'Relay04-Lamp.glb',
  Door: 'Relay04-Door.glb', Bulkhead: 'Relay04-Bulkhead.glb', Breaker: 'Relay04-Breaker.glb',
  Flashlight: 'Relay04-Flashlight.glb', Logbook: 'Relay04-Logbook.glb', Keyboard: 'Relay04-Keyboard.glb',
  CRT: 'Relay04-CRT.glb', Mic: 'Relay04-Mic.glb', Radio: 'Relay04-Radio.glb', outpost: 'Relay04-outpost.glb',
  bridge: 'Relay04-bridge.glb', tower: 'Relay04-tower.glb', wall: 'Relay04-wall.glb', plate: 'Relay04-plate.glb',
  locker: 'Relay04-locker.glb', duct: 'Relay04-duct.glb', ridge: 'Relay04-ridge.glb', desk: 'Relay04-desk.glb',
  chair: 'Relay04-chair.glb', archive: 'Relay04-archive.glb', bulletin: 'Relay04-bulletin.glb', hatch: 'Relay04-hatch.glb',
  torch: 'Relay04-torch.glb', tasklamp: 'Relay04-tasklamp.glb', keycase: 'Relay04-keycase.glb', ledger: 'Relay04-ledger.glb',
  sconce: 'Relay04-sconce.glb', fusebox: 'Relay04-fusebox.glb', porthole: 'Relay04-porthole.glb',
};

function disposeRootResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

function dynamicScreen(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  return { canvas, context, texture };
}

function labelTexture(lines: string[], foreground = '#e3d6af', background = '#202827'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = background; context.fillRect(0, 0, 768, 256);
  context.strokeStyle = foreground; context.lineWidth = 5; context.strokeRect(11, 11, 746, 234);
  context.fillStyle = foreground; context.textAlign = 'center'; context.textBaseline = 'middle';
  context.font = `bold ${Math.min(150, 180 / lines.length)}px monospace`;
  lines.forEach((line, index) => context.fillText(line, 384, 128 + (index - (lines.length - 1) / 2) * 85, 700));
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}

interface BreakerInternals {
  group: THREE.Group;
  update: (states: Record<CircuitId, CircuitState>) => void;
}

function buildBreakerInternals(group: THREE.Group): BreakerInternals {
  group.position.set(0.309, 0, -0.058);
  group.rotation.y = Math.PI;
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  return { group, update(states) { for (const id of CIRCUIT_ORDER) (group.userData as Record<string, CircuitState>)[id] = states[id]; } };
}

export async function buildV3Scene(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): Promise<V3SceneBuild> {
  const loader = new GLTFLoader();
  const base = `${import.meta.env.BASE_URL}assets/relay-v3/`;
  const results = await Promise.allSettled(Object.entries(FILES).map(async ([name, file]) => {
    return [name, (await loader.loadAsync(base + file)).scene] as const;
  }));
  const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
  if (failure) {
    for (const result of results) if (result.status === 'fulfilled') disposeRootResources(result.value[1]);
    const file = Object.entries(FILES)[results.indexOf(failure)]?.[1] ?? 'unknown';
    throw new Error(`Unable to load Relay V3 asset ${file}: ${failure.reason instanceof Error ? failure.reason.message : String(failure.reason)}`);
  }
  const entries = results.map((result) => (result as PromiseFulfilledResult<readonly [string, THREE.Group]>).value);
  const models = Object.fromEntries(entries) as Record<string, THREE.Group>;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101b28);
  scene.fog = new THREE.FogExp2(0x263b50, 0.008);
  const place = (name: string, x: number, y: number, z: number, angle = 0, parent: THREE.Object3D = scene) => {
    const object = models[name]; object.position.set(x, y, z); object.rotation.y = angle; parent.add(object); return object;
  };
  const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, color: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.76, metalness: 0.22 }));
    mesh.name = name; mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };
  const occluders: THREE.Object3D[] = [];
  const interactives: THREE.Object3D[] = [];
  const interactive = (id: string, label: string, object: THREE.Object3D) => {
    object.userData.interactionId = id; object.userData.interactionLabel = label; interactives.push(object); return object;
  };

  // V3 architectural shell: the generated wall, floor and duct assets dress these collision volumes.
  for (const side of [-1, 1]) {
    occluders.push(box(`side-${side}`, side * 3.04, 1.5, 3.7, 0.12, 3, 7.4, 0x26363d));
    box(`side-wainscot-${side}`, side * 2.965, 1.04, 3.7, 0.03, 0.095, 7.4, 0x6e482d);
  }
  occluders.push(box('south-wall', 0, 1.5, 7.44, 6, 3, 0.12, 0x111a20));
  box('ceiling', 0, 3.04, 3.7, 6, 0.12, 7.4, 0x1b2528);
  for (let index = 0; index < 12; index += 1) box(`floor-${index}`, 0, -0.055, 0.31 + index * 0.62, 6, 0.11, 0.594, index % 2 ? 0x242827 : 0x292c2d);
  box('north-left', -2.12, 1.5, 0, 1.86, 3, 0.09, 0x334349);
  box('north-right', 2.12, 1.5, 0, 1.86, 3, 0.09, 0x334349);
  box('north-below-window', 0, 0.79, 0, 2.4, 1.57, 0.1, 0x334349);
  box('north-above-window', 0, 2.75, 0, 2.4, 0.56, 0.1, 0x334349);

  const desk = new THREE.Group(); desk.position.z = 0.65; scene.add(desk);
  const lamp = bindLamp(place('Lamp', 0, 0, 0, 0, desk));
  const keyboard = bindKeyboard(place('Keyboard', 0, 0, 0, 0, desk));
  interactive('logbook', 'Read operator log', place('Logbook', -0.32, 0.9, 0.323, 0, desk));
  const screen = dynamicScreen(640, 460);
  screen.texture.flipY = false;
  const frequency = dynamicScreen(512, 128);
  const crt = bindCRT(place('CRT', -0.72, 0.9, -0.085, 0, desk), screen.texture);
  const radio = bindRadio(place('Radio', 0.62, 0.901, -0.08, 0, desk), frequency.texture);
  interactive('radio', 'Operate radio', radio.display.parent ?? models.Radio);
  interactive('microphone', 'Use push-to-talk microphone', place('Mic', -0.02, 0.9, 0.25, 0, desk));
  interactive('keyboard', 'Use keyboard', models.Keyboard);
  interactive('crt', 'Inspect station display', models.CRT);

  const windowFrame = place('Window', 0, 2.03, 0);
  const exterior = place('Exterior', 0, 2.03, 0);
  const weather = bindWindow(windowFrame, exterior);
  const presenceMaterial = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
  const windowPresence = new THREE.Group();
  windowPresence.name = 'window-presence';
  const presenceHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), presenceMaterial);
  presenceHead.position.y = 1.72;
  const presenceTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.72, 4, 10), presenceMaterial);
  presenceTorso.position.y = 1.16;
  const presenceLegs = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.66, 4, 8), presenceMaterial);
  presenceLegs.position.y = 0.48;
  windowPresence.add(presenceHead, presenceTorso, presenceLegs);
  windowPresence.position.set(1.35, 0, -8.5);
  windowPresence.visible = false;
  scene.add(windowPresence);
  const doorRoot = interactive('door', 'Inspect airlock', place('Door', 0, 0, 5.94, Math.PI));
  const door = bindDoor(doorRoot);
  const bulkhead = bindBulkhead(place('Bulkhead', 0, 2.57, 5.83, Math.PI));

  const breakerRoot = place('Breaker', 2.98, 1.45, 3.7, -Math.PI / 2);
  const breaker = bindBreaker(breakerRoot);
  breaker.cover.position.z += 0.1;
  const panelGlow = new THREE.PointLight(0xffc979, 0, 1.4, 2); panelGlow.position.set(0, 0, 0.38); breakerRoot.add(panelGlow);
  interactive('breaker', 'Open breaker cabinet', breaker.cover);
  const switches = breaker.switches as Record<CircuitId, THREE.Object3D>;
  for (const id of CIRCUIT_ORDER) interactive(`circuit-${id}`, `${id} circuit switch`, switches[id]);
  const circuits = new CircuitPanel();

  const flashlightRoot = models.Flashlight;
  flashlightRoot.position.set(0.17, -0.132, -0.34); flashlightRoot.rotation.set(0.125, 0.165, 0); flashlightRoot.visible = false; camera.add(flashlightRoot);
  const flashlight = bindFlashlight(flashlightRoot, { shadows: true });
  flashlight.lamp.angle = 0.5;
  flashlight.lamp.distance = 16;

  const hemi = new THREE.HemisphereLight(0xa9cdff, 0x443732, 0.42); scene.add(hemi);
  const ceilingFeed = new THREE.PointLight(0xc6e1ff, 2.1, 5); ceilingFeed.position.set(0, 2.65, 3); scene.add(ceilingFeed);
  const warm = new THREE.PointLight(0xffa649, 1.5, 3); warm.position.set(-1.19, 1.51, 1.78); scene.add(warm);
  const crtGlow = new THREE.PointLight(0x7cc6ff, 1.4, 3); crtGlow.position.set(0.2, 2.21, 1.13); scene.add(crtGlow);
  const emergencyFill = new THREE.PointLight(0x7797ad, 0, 6, 2); emergencyFill.position.set(0, 1.7, 5.7); scene.add(emergencyFill);
  const airlockLight = new THREE.PointLight(0x9bb8c8, 0, 4, 2); airlockLight.position.set(0, 2.1, 6.7); scene.add(airlockLight);
  const fifthGlow = new THREE.PointLight(0x7795c2, 0, 5, 2); fifthGlow.position.set(0, 2.2, 0.6); scene.add(fifthGlow);
  const fixture = buildFluorescentFixture(models.Fixture); scene.add(fixture.group);
  const refresh = dress(scene, models, renderer, ceilingFeed);
  const internals = buildBreakerInternals(models.Internals); breaker.cover.add(internals.group);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const root of [fixture.group, internals.group]) {
    root.updateMatrix();
    root.matrixAutoUpdate = false;
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.anisotropy = anisotropy;
        }
      }
    });
  }

  const innerHatch = models.hatch.clone(true);
  innerHatch.rotation.y = -Math.PI / 2;
  const hatchBounds = new THREE.Box3().setFromObject(innerHatch, true);
  const hatchSize = hatchBounds.getSize(new THREE.Vector3());
  innerHatch.position.sub(hatchBounds.getCenter(new THREE.Vector3()));
  const innerHatchPivot = new THREE.Group();
  innerHatchPivot.add(innerHatch);
  innerHatchPivot.scale.set(1.5 / hatchSize.x, 2.35 / hatchSize.y, 0.12 / hatchSize.z);
  innerHatchPivot.position.set(0, 1.175, 7.22);
  innerHatch.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  scene.add(innerHatchPivot);

  const stainCanvas = document.createElement('canvas'); stainCanvas.width = stainCanvas.height = 256;
  const stainContext = stainCanvas.getContext('2d')!;
  const stainGradient = stainContext.createRadialGradient(128, 128, 18, 128, 128, 120);
  stainGradient.addColorStop(0, 'rgba(45,24,10,0.05)'); stainGradient.addColorStop(0.72, 'rgba(45,24,10,0.22)'); stainGradient.addColorStop(0.8, 'rgba(45,24,10,0.32)'); stainGradient.addColorStop(1, 'rgba(45,24,10,0)');
  stainContext.fillStyle = stainGradient; stainContext.fillRect(0, 0, 256, 256);
  const stainTexture = new THREE.CanvasTexture(stainCanvas); stainTexture.colorSpace = THREE.SRGBColorSpace;
  const coffee = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: stainTexture, transparent: true, depthWrite: false, roughness: 0.9 }));
  coffee.rotation.x = -Math.PI / 2; coffee.position.set(0.28, 0.907, 0.82); scene.add(coffee);
  const recordMap = labelTexture(['MAINTENANCE', 'BALLAST 04 / 17 JUL', 'CHECK CAGE & EARTH'], '#2b2a20', '#b9ad84');
  const record = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.107), new THREE.MeshStandardMaterial({ map: recordMap, roughness: 0.92 }));
  record.position.set(2.925, 1.62, 2.15); record.rotation.y = -Math.PI / 2; scene.add(record);
  const clothMaterial = new THREE.MeshStandardMaterial({ color: 0x4b3930, roughness: 1 });
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.22, 9), clothMaterial); cloth.position.set(2.12, 2.32, 0.3); cloth.rotation.z = 0.18; cloth.castShadow = true; scene.add(cloth);

  const chair = scene.getObjectByName('chair');
  if (chair) interactive('chair', 'Sit down', chair);
  for (const object of [scene.getObjectByName('desk'), scene.getObjectByName('locker'), scene.getObjectByName('archive'), windowFrame, breakerRoot, doorRoot]) {
    if (!object) continue;
    object.traverse((child) => { if (child instanceof THREE.Mesh) { child.castShadow = true; child.receiveShadow = true; occluders.push(child); } });
  }

  let shutterOpen = false;
  let breakerOpen = false;
  let coverAmount = 0;
  let doorAmount = 0;
  let quality: 'low' | 'medium' | 'high' = 'medium';
  let seated = false;
  let reducedMotion = false;
  let flashingReduction = false;
  let stormGust = false;
  let windowPresenceTarget = 0;
  let windowPresenceAmount = 0;
  let chairShiftTarget = 0;
  let radioException = false;
  const environmentalDynamics = new EnvironmentalDynamics();
  let environmentalSample = environmentalDynamics.sample('normal', 0);
  let displayAccumulator = 0;
  let restoredAt = -1;
  const gl = renderer.getContext();
  const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const softwareRenderer = rendererInfo ? /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL))) : false;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.16, 0.25, 1.05);
  composer.addPass(bloom);
  const grain = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 0.018 } },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float time; uniform float amount; varying vec2 vUv; float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} void main(){vec4 c=texture2D(tDiffuse,vUv); float n=hash(vUv*vec2(1920.0,1080.0)+time)-0.5; c.rgb+=n*amount; gl_FragColor=c;}',
  });
  composer.addPass(grain);
  composer.addPass(new OutputPass());

  const drawDisplays = (state: RelayDisplayState) => {
    const powered = state.power === 'normal' || state.power === 'restored';
    const c = screen.context; c.fillStyle = '#031810'; c.fillRect(0, 0, 640, 460); c.fillStyle = '#81ffc4'; c.textAlign = 'center';
    c.font = 'bold 44px monospace'; c.fillText('VESPER   /   04', 320, 88); c.strokeStyle = '#75e3ab'; c.lineWidth = 4; c.strokeRect(64, 130, 512, 181);
    c.font = '32px monospace'; c.fillText(radioException ? 'CARRIER  •  UNKNOWN' : powered ? 'RELAY  •  ONLINE' : 'RELAY  •  OFFLINE', 320, 208);
    c.fillText(state.channel === '05' ? 'CH 05   /   UNKNOWN' : `CH ${state.channel}   /   MERCER`, 320, 269);
    c.fillText(state.channel === '05' ? '7.132 MHz' : `${state.frequency.toFixed(3)} MHz`, 320, 390); screen.texture.needsUpdate = true;
    const f = frequency.context; f.fillStyle = '#1a0e04'; f.fillRect(0, 0, 512, 128); f.fillStyle = '#ffb544'; f.font = 'bold 82px monospace'; f.fillText(state.channel === '05' ? '7.132' : state.frequency.toFixed(3), 45, 96); frequency.texture.needsUpdate = true;
  };
  drawDisplays({ power: 'normal', frequency: 121.525, signal: 0.72, shutterOpen: false, radioActive: false, channel: '02' });

  return {
    scene, occluders, interactives,
    setShutterOpen(open) { shutterOpen = open; },
    setBreakerOn(on) { for (const id of CIRCUIT_ORDER) circuits.set(id, on ? 'on' : 'trip'); if (!on) restoredAt = -1; },
    isShutterClear() { return doorAmount > 0.98; },
    setCircuit(id, state) { circuits.set(id, state); breaker.set(id, state); },
    setBreakerOpen(open) { breakerOpen = open; },
    isBreakerOpen() { return coverAmount > 0.95; },
    setFlashlight(on) { flashlightRoot.visible = on; flashlight.setPower(on); },
    setSeated(next) { seated = next; },
    setReducedMotion(next) { reducedMotion = next; },
    setFlashingReduction(next) { flashingReduction = next; },
    getEnvironmentalSample() { return environmentalSample; },
    setWindowPresence(active) { windowPresenceTarget = active ? 0.72 : 0; windowPresence.visible = active || windowPresenceAmount > 0.01; },
    setChairShift(active) { chairShiftTarget = active ? 0.14 : 0; },
    setRadioException(active) { radioException = active; },
    setQuality(next) {
      quality = next;
      bloom.enabled = next === 'high' && !softwareRenderer;
      grain.enabled = next === 'high' && !softwareRenderer;
      renderer.shadowMap.enabled = next !== 'low';
      fixture.light.castShadow = next !== 'low';
      fixture.light.shadow.mapSize.set(next === 'high' ? 1024 : 512, next === 'high' ? 1024 : 512);
      flashlight.lamp.castShadow = next !== 'low';
      flashlight.lamp.shadow.mapSize.set(next === 'high' ? 1024 : 512, next === 'high' ? 1024 : 512);
    },
    resize(width, height) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      composer.setSize(width, height);
    },
    update(dt, elapsed, state) {
      if (state.power === 'restored' && restoredAt < 0) restoredAt = elapsed;
      const lightingElapsed = restoredAt < 0 ? elapsed : elapsed - restoredAt;
      environmentalSample = environmentalDynamics.sample(state.power, lightingElapsed, reducedMotion, flashingReduction);
      fixture.setMode(state.power, lightingElapsed, environmentalSample);
      const powered = state.power === 'normal' || state.power === 'restored';
      ceilingFeed.visible = powered; warm.visible = powered; lamp.power(powered, powered); lamp.light.intensity = 3.6 * (1 - environmentalSample.lampInstability * 0.35); crt.power(powered || radioException); crtGlow.intensity = radioException ? 0.35 : powered ? 1.4 - environmentalSample.interference * 0.35 : 0.25;
      hemi.intensity = state.power === 'emergency' ? 0.3 : powered ? 0.48 : 0.16;
      bulkhead.set(state.power === 'emergency' ? 1 : powered ? 0.18 : 0.55);
      emergencyFill.intensity = state.power === 'emergency' ? 1.5 : state.power === 'blackout' ? 0.45 : 0;
      airlockLight.intensity = shutterOpen ? 1.8 : 0;
      fifthGlow.intensity = state.channel === '05' ? 2.2 + Math.sin(elapsed * 2.4) * 0.25 : 0;
      panelGlow.intensity = coverAmount > 0.5 ? 0.32 : 0;
      const nextGust = environmentalSample.stormIntensity > 0.72;
      if (nextGust !== stormGust) { stormGust = nextGust; weather.gust(stormGust); }
      weather.update(dt);
      windowPresenceAmount += (windowPresenceTarget - windowPresenceAmount) * Math.min(1, dt * 0.55);
      presenceMaterial.opacity = windowPresenceAmount;
      windowPresence.position.x = 1.35 + Math.sin(elapsed * 0.19) * 0.18;
      windowPresence.visible = windowPresenceAmount > 0.01;
      if (chair) {
        chair.rotation.y += ((seated ? 0.18 : 0.32) + chairShiftTarget - chair.rotation.y) * Math.min(1, dt * 3.2);
        chair.updateMatrix();
      }
      coverAmount += ((breakerOpen ? 1 : 0) - coverAmount) * Math.min(1, dt * 4.5); breaker.open(coverAmount);
      doorAmount += ((shutterOpen ? 1 : 0) - doorAmount) * Math.min(1, dt * 1.4); door.seek(doorAmount);
      displayAccumulator += dt;
      if (displayAccumulator > 0.2) { displayAccumulator = 0; drawDisplays(state); radio.update({ channel: Number(state.channel), powered, transmitting: state.radioActive, angle: (state.frequency - 121.5) * 0.3 }); }
      internals.update({ MAIN: circuits.get('MAIN'), RADIO: circuits.get('RADIO'), HEAT: circuits.get('HEAT'), LIGHTS: circuits.get('LIGHTS') });
      refresh();
      grain.uniforms.time.value = elapsed;
    },
    render() {
      if (quality === 'high' && bloom.enabled) composer.render();
      else renderer.render(scene, camera);
      void quality;
    },
    dispose() {
      keyboard.dispose(); weather.dispose(); door.leaf.removeFromParent(); flashlight.dispose(); lamp.dispose(); breaker.dispose(); crt.dispose(); radio.dispose(); bulkhead.dispose();
      screen.texture.dispose(); frequency.texture.dispose();
      disposeRootResources(scene);
      composer.dispose(); flashlightRoot.removeFromParent(); scene.clear();
    },
  };
}

interface FluorescentFixture {
  group: THREE.Group;
  light: THREE.SpotLight;
  setMode: (mode: RelayDisplayState['power'], elapsed: number, sample: EnvironmentalSample) => void;
}

function buildFluorescentFixture(group: THREE.Group): FluorescentFixture {
  group.name = 'fluorescent-fixture';
  group.position.set(0, 2.98, 3);
  const basePosition = group.position.clone();
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.receiveShadow = true;
    object.castShadow = object.name === 'housing-top';
  });
  const materialFor = (name: string) => {
    const mesh = group.getObjectByName(name);
    if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial)) {
      throw new Error('Missing fluorescent fixture material on ' + name);
    }
    return mesh.material;
  };
  const tubeMaterials = ['tube-a', 'tube-b'].map(materialFor);
  for (const material of tubeMaterials) material.emissive.setHex(0xb8d8ff);
  const diffuser = materialFor('diffuser');
  diffuser.transparent = true;
  diffuser.opacity = 0.1;
  diffuser.depthWrite = false;
  diffuser.side = THREE.DoubleSide;
  const light = new THREE.SpotLight(0xc4dcff, 3.4, 7, 1.18, 0.72, 1.7);
  light.position.set(0, -0.46, 0); light.target.position.set(0, -2.8, 0); light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024); light.shadow.camera.near = 0.1; light.shadow.camera.far = 7; light.shadow.bias = -0.0004; light.shadow.normalBias = 0.015;
  group.add(light, light.target);
  return {
    group, light,
    setMode(mode, elapsed, sample) {
      const unstable = mode === 'unstable';
      const brownout = mode === 'brownout';
      const emergency = mode === 'emergency';
      group.position.y = basePosition.y + Math.sin(elapsed * 41) * sample.fixtureVibration * 0.0015;
      group.rotation.z = Math.sin(elapsed * 29) * sample.fixtureVibration * 0.0008;
      group.updateMatrix();
      light.visible = sample.tubeA > 0.02 || sample.tubeB > 0.02;
      light.intensity = (sample.tubeA * 3.2 + sample.tubeB * 1.8) * (brownout ? 0.55 : unstable ? 0.8 : 1);
      tubeMaterials[0].emissiveIntensity = sample.tubeA;
      tubeMaterials[1].emissiveIntensity = sample.tubeB;
      diffuser.color.setHex(emergency ? 0x7b4a42 : 0xc7c2a2);
    },
  };
}

