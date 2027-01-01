import * as THREE from 'three';

export function createLabelTexture(
  text: string,
  foreground = '#b9c8a8',
  background = '#1a2016',
  width = 512,
  height = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable.');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(190,210,170,0.25)';
  context.strokeRect(4, 4, width - 8, height - 8);
  context.fillStyle = foreground;
  context.font = 'bold 42px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, width / 2, height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createLabelPlane(
  text: string,
  width: number,
  height: number,
  position: THREE.Vector3,
  rotationY = 0,
): THREE.Mesh {
  const texture = createLabelTexture(text);
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.copy(position);
  mesh.rotation.y = rotationY;
  return mesh;
}
