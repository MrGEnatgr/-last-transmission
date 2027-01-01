import * as THREE from 'three';

export interface ExteriorBuild {
  group: THREE.Group;
  light: THREE.DirectionalLight;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildExterior(): ExteriorBuild {
  const group = new THREE.Group();
  group.name = 'antarctic-exterior';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const material = (color: number, roughness = 0.9, metalness = 0) => {
    const created = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(created);
    return created;
  };
  const box = (id: string, width: number, height: number, depth: number, x: number, y: number, z: number, surface: THREE.Material) => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, surface);
    mesh.name = id;
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  const frameMaterial = material(0x4b5548, 0.62, 0.42);
  const frostMaterial = new THREE.MeshStandardMaterial({ color: 0xb7c8c4, roughness: 0.95, transparent: true, opacity: 0.55 });
  materials.push(frostMaterial);
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x8faeb8,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
  });
  materials.push(glassMaterial);

  box('window-frame-left', 0.12, 1.18, 0.12, 1.14, 1.65, 0.02, frameMaterial);
  box('window-frame-right', 0.12, 1.18, 0.12, 5.06, 1.65, 0.02, frameMaterial);
  box('window-frame-top', 4.02, 0.12, 0.12, 3.1, 2.24, 0.02, frameMaterial);
  box('window-frame-bottom', 4.02, 0.12, 0.12, 3.1, 1.06, 0.02, frameMaterial);
  box('window-mullion', 0.07, 1.08, 0.08, 3.1, 1.65, 0.04, frameMaterial);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.84, 1.08), glassMaterial);
  glass.position.set(3.1, 1.65, 0.055);
  group.add(glass);
  geometries.push(glass.geometry);

  for (let index = 0; index < 18; index += 1) {
    const frost = box(
      'window-frost',
      0.08 + Math.random() * 0.22,
      0.015 + Math.random() * 0.04,
      0.012,
      1.3 + Math.random() * 3.6,
      1.1 + Math.random() * 0.12,
      0.075,
      frostMaterial,
    );
    frost.rotation.z = Math.random() * 0.8 - 0.4;
  }

  const snowMaterial = material(0x9fb4bd, 0.98, 0);
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), snowMaterial);
  snow.rotation.x = -Math.PI / 2;
  snow.position.set(0, -0.15, -25);
  group.add(snow);
  geometries.push(snow.geometry);

  const distantMaterial = material(0x27333a, 0.85, 0.08);
  box('distant-station-a', 8, 2.4, 4, -8, 1.1, -22, distantMaterial);
  box('distant-station-b', 5, 1.6, 3, 7, 0.7, -26, distantMaterial);
  box('distant-station-c', 3, 1.2, 2, 14, 0.5, -30, distantMaterial);

  const towerMaterial = material(0x38454b, 0.55, 0.55);
  const tower = new THREE.Group();
  tower.name = 'communications-tower';
  tower.position.set(8, 0, -19);
  group.add(tower);
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 11, 8), towerMaterial);
      leg.position.set(x, 5.5, z);
      leg.rotation.z = x * 0.025;
      tower.add(leg);
      geometries.push(leg.geometry);
    }
  }
  for (let y = 1; y < 11; y += 1.5) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.05), towerMaterial);
    brace.position.y = y;
    tower.add(brace);
    geometries.push(brace.geometry);
  }
  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0xff4b36, toneMapped: false });
  materials.push(beaconMaterial);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), beaconMaterial);
  beacon.position.set(0, 11.2, 0);
  tower.add(beacon);
  geometries.push(beacon.geometry);
  const beaconLight = new THREE.PointLight(0xff4b36, 0, 12, 2);
  beaconLight.position.copy(beacon.position);
  tower.add(beaconLight);

  const particleCount = 700;
  const positions = new Float32Array(particleCount * 3);
  const speeds = new Float32Array(particleCount);
  for (let index = 0; index < particleCount; index += 1) {
    positions[index * 3] = -12 + Math.random() * 30;
    positions[index * 3 + 1] = Math.random() * 9;
    positions[index * 3 + 2] = -2 - Math.random() * 28;
    speeds[index] = 1.5 + Math.random() * 3.5;
  }
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometries.push(snowGeometry);
  const snowParticleMaterial = new THREE.PointsMaterial({ color: 0xc7d7da, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false });
  materials.push(snowParticleMaterial);
  const snowParticles = new THREE.Points(snowGeometry, snowParticleMaterial);
  group.add(snowParticles);

  const exteriorLight = new THREE.DirectionalLight(0x7fa6bd, 0.65);
  exteriorLight.position.set(-4, 6, -8);
  group.add(exteriorLight);

  return {
    group,
    light: exteriorLight,
    update(dt: number, elapsed: number) {
      const attribute = snowGeometry.getAttribute('position') as THREE.BufferAttribute;
      for (let index = 0; index < particleCount; index += 1) {
        let x = attribute.getX(index) + dt * speeds[index] * 0.8;
        let y = attribute.getY(index) - dt * speeds[index] * 0.35;
        if (x > 18) x = -12;
        if (y < 0) y = 9;
        attribute.setX(index, x);
        attribute.setY(index, y);
      }
      attribute.needsUpdate = true;
      const blink = Math.sin(elapsed * 2.4) > 0.86;
      beaconMaterial.color.setHex(blink ? 0xff6a4f : 0x5a1c14);
      beaconLight.intensity = blink ? 18 : 0;
    },
    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const surface of materials) surface.dispose();
      for (const texture of textures) texture.dispose();
      group.clear();
    },
  };
}
