import * as THREE from 'three';
// Pass gltf.scene and the existing CanvasTexture. Caller owns the texture.
export function bindCRT(root, texture) {
  const screen = root.getObjectByName('screen');
  if (!screen?.isMesh) throw Error('Missing CRT screen');
  const original = screen.material;
  const live = new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  screen.material = live;
  return {power(on){screen.material=on?live:original},
          dispose(){screen.material=original;live.dispose()}};
}
