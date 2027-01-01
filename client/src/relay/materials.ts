import * as THREE from 'three';

function canvasTexture(size: number, draw: (context: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable.');
  draw(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function noise(context: CanvasRenderingContext2D, size: number, amount: number, alpha: number): void {
  for (let index = 0; index < amount; index += 1) {
    const shade = Math.random() > 0.5 ? 255 : 0;
    context.fillStyle = `rgba(${shade},${shade},${shade},${alpha * Math.random()})`;
    const x = Math.random() * size;
    const y = Math.random() * size;
    context.fillRect(x, y, Math.random() * 2 + 0.5, Math.random() * 2 + 0.5);
  }
}

export interface RelayMaterials {
  floor: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  wallLower: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  aluminium: THREE.MeshStandardMaterial;
  laminate: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  yellow: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  green: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createRelayMaterials(): RelayMaterials {
  const textures: THREE.Texture[] = [];
  const floorMap = canvasTexture(256, (context, size) => {
    context.fillStyle = '#252a23';
    context.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      for (let x = 0; x < size; x += 32) {
        context.fillStyle = (x + y) % 64 === 0 ? '#2b3028' : '#22271f';
        context.fillRect(x + 1, y + 1, 30, 30);
      }
    }
    noise(context, size, 1400, 0.08);
  });
  floorMap.repeat.set(6, 4.5);
  textures.push(floorMap);

  const wallMap = canvasTexture(256, (context, size) => {
    context.fillStyle = '#68705a';
    context.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 64) {
      context.fillStyle = 'rgba(20,25,18,0.22)';
      context.fillRect(0, y, size, 2);
      context.fillStyle = 'rgba(255,255,255,0.05)';
      context.fillRect(0, y + 2, size, 1);
    }
    noise(context, size, 1800, 0.07);
    for (let index = 0; index < 20; index += 1) {
      context.strokeStyle = 'rgba(30,35,26,0.18)';
      context.beginPath();
      const x = Math.random() * size;
      const y = Math.random() * size;
      context.moveTo(x, y);
      context.lineTo(x + Math.random() * 18 - 9, y + Math.random() * 18 - 9);
      context.stroke();
    }
  });
  wallMap.repeat.set(3, 1.5);
  textures.push(wallMap);

  const steelMap = canvasTexture(256, (context, size) => {
    context.fillStyle = '#4a5244';
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 900; index += 1) {
      context.strokeStyle = `rgba(255,255,255,${Math.random() * 0.04})`;
      context.beginPath();
      const y = Math.random() * size;
      context.moveTo(0, y);
      context.lineTo(size, y + Math.random() * 2);
      context.stroke();
    }
    noise(context, size, 900, 0.06);
  });
  steelMap.repeat.set(2, 2);
  textures.push(steelMap);

  const laminateMap = canvasTexture(256, (context, size) => {
    context.fillStyle = '#3b3428';
    context.fillRect(0, 0, size, size);
    for (let index = 0; index < 120; index += 1) {
      context.strokeStyle = `rgba(120,100,70,${Math.random() * 0.08})`;
      context.beginPath();
      const y = Math.random() * size;
      context.moveTo(0, y);
      context.bezierCurveTo(size * 0.3, y + 4, size * 0.7, y - 4, size, y);
      context.stroke();
    }
    noise(context, size, 700, 0.05);
  });
  textures.push(laminateMap);

  const floor = new THREE.MeshStandardMaterial({ map: floorMap, color: 0x8a9380, roughness: 0.92, metalness: 0.02 });
  const ceiling = new THREE.MeshStandardMaterial({ color: 0x343b2e, roughness: 0.95, metalness: 0.02 });
  const wall = new THREE.MeshStandardMaterial({ map: wallMap, color: 0xa7ad97, roughness: 0.86, metalness: 0.06 });
  const wallLower = new THREE.MeshStandardMaterial({ color: 0x293126, roughness: 0.8, metalness: 0.12 });
  const steel = new THREE.MeshStandardMaterial({ map: steelMap, color: 0x9aa28d, roughness: 0.58, metalness: 0.48 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x20261d, roughness: 0.62, metalness: 0.55 });
  const aluminium = new THREE.MeshStandardMaterial({ color: 0x9fa69a, roughness: 0.38, metalness: 0.78 });
  const laminate = new THREE.MeshStandardMaterial({ map: laminateMap, color: 0xb0a184, roughness: 0.62, metalness: 0.02 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x11140f, roughness: 0.98, metalness: 0 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xb9b396, roughness: 0.95, metalness: 0 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xb08b3d, roughness: 0.68, metalness: 0.22 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8e3f31, roughness: 0.58, metalness: 0.25 });
  const green = new THREE.MeshStandardMaterial({ color: 0x6f8b58, roughness: 0.6, metalness: 0.18 });

  return {
    floor,
    ceiling,
    wall,
    wallLower,
    steel,
    darkSteel,
    aluminium,
    laminate,
    rubber,
    paper,
    yellow,
    red,
    green,
    dispose() {
      for (const texture of textures) texture.dispose();
      for (const surface of [floor, ceiling, wall, wallLower, steel, darkSteel, aluminium, laminate, rubber, paper, yellow, red, green]) {
        surface.dispose();
      }
    },
  };
}
