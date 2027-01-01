import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { Workstation } from './Workstation.js';
import type { WorkstationProps } from './Workstation.js';

interface BenchmarkStats {
  fps: number;
  p95Ms: number;
  drawCalls: number;
  triangles: number;
}

interface ThreeJsWorkstationProps extends WorkstationProps {
  benchmark?: boolean;
}

export function ThreeJsWorkstation(props: ThreeJsWorkstationProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<BenchmarkStats>({ fps: 0, p95Ms: 0, drawCalls: 0, triangles: 0 });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setError('WebGL is unavailable. The standard workstation remains playable.');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * 0.75);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x050705, 1);
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'three-canvas';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050705);
    scene.fog = new THREE.FogExp2(0x050705, 0.055);

    const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 30);
    camera.position.set(0, 1.55, 3.4);
    camera.lookAt(0, 1.22, -1.1);

    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(window.innerWidth, window.innerHeight);
    cssRenderer.domElement.style.position = 'absolute';
    cssRenderer.domElement.style.inset = '0';
    cssRenderer.domElement.style.pointerEvents = 'none';
    cssRenderer.domElement.style.zIndex = '2';
    mount.appendChild(cssRenderer.domElement);

    const ambient = new THREE.AmbientLight(0x6d7d62, 0.22);
    scene.add(ambient);
    const hemisphere = new THREE.HemisphereLight(0x9fb6c4, 0x171c12, 0.34);
    scene.add(hemisphere);

    const coldWindowLight = new THREE.DirectionalLight(0x9bb8cf, 0.65);
    coldWindowLight.position.set(3.5, 2.6, -1.8);
    coldWindowLight.castShadow = true;
    coldWindowLight.shadow.mapSize.set(1024, 1024);
    scene.add(coldWindowLight);

    const overhead = new THREE.SpotLight(0xd7e2cf, 1.1, 8, Math.PI / 4, 0.65, 1.4);
    overhead.position.set(0, 3.1, -0.2);
    overhead.target.position.set(0, 0.8, -0.8);
    overhead.castShadow = true;
    overhead.shadow.mapSize.set(1024, 1024);
    scene.add(overhead, overhead.target);

    const crtGlow = new THREE.PointLight(0x86c968, 0.75, 3.2, 2);
    crtGlow.position.set(0, 1.45, -0.85);
    scene.add(crtGlow);
    const radioGlow = new THREE.PointLight(0xd7a64c, 0.28, 1.8, 2);
    radioGlow.position.set(-1.35, 1.15, -0.2);
    scene.add(radioGlow);

    const materials: THREE.Material[] = [];
    const geometries: THREE.BufferGeometry[] = [];
    const material = (color: number, roughness = 0.8, metalness = 0.08) => {
      const created = new THREE.MeshStandardMaterial({ color, roughness, metalness });
      materials.push(created);
      return created;
    };
    const box = (
      width: number,
      height: number,
      depth: number,
      color: number,
      x: number,
      y: number,
      z: number,
      roughness = 0.8,
      metalness = 0.08,
    ) => {
      const geometry = new THREE.BoxGeometry(width, height, depth);
      geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material(color, roughness, metalness));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };
    const cylinder = (
      radius: number,
      height: number,
      color: number,
      x: number,
      y: number,
      z: number,
      segments = 20,
    ) => {
      const geometry = new THREE.CylinderGeometry(radius, radius, height, segments);
      geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material(color, 0.7, 0.16));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      scene.add(mesh);
      return mesh;
    };
    const cable = (points: THREE.Vector3[], radius = 0.018) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const geometry = new THREE.TubeGeometry(curve, 48, radius, 8, false);
      geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material(0x090b08, 0.95, 0));
      mesh.castShadow = true;
      scene.add(mesh);
      return mesh;
    };

    box(8, 0.12, 8, 0x11150f, 0, -0.06, -0.5, 0.95, 0);
    box(8, 3.2, 0.12, 0x1a2017, 0, 1.6, -2.65, 0.9, 0.05);
    box(0.12, 3.2, 6, 0x171c14, -4, 1.6, -0.5, 0.9, 0.05);
    box(0.12, 3.2, 6, 0x171c14, 4, 1.6, -0.5, 0.9, 0.05);
    box(8, 0.1, 6, 0x10140e, 0, 3.2, -0.5, 0.95, 0);

    box(4.2, 0.14, 1.65, 0x3a4031, 0, 0.86, -0.65, 0.78, 0.12);
    box(0.16, 0.82, 0.16, 0x22281d, -1.75, 0.41, -0.95, 0.7, 0.2);
    box(0.16, 0.82, 0.16, 0x22281d, 1.75, 0.41, -0.95, 0.7, 0.2);
    box(3.7, 0.12, 0.12, 0x22281d, 0, 0.28, -1.15, 0.7, 0.2);

    box(2.36, 1.5, 0.58, 0x252b20, 0, 1.48, -1.38, 0.76, 0.14);
    box(2.12, 1.26, 0.08, 0x0a0e08, 0, 1.48, -1.06, 0.9, 0.02);
    box(1.96, 1.1, 0.02, 0x071006, 0, 1.48, -1.01, 0.9, 0);
    box(2.0, 0.12, 0.1, 0x343d2b, 0, 0.79, -1.03, 0.7, 0.18);

    const screenElement = document.createElement('div');
    screenElement.className = 'crt-interface';
    screenElement.style.width = '1280px';
    screenElement.style.height = '720px';
    screenElement.style.pointerEvents = 'auto';
    const screenObject = new CSS3DObject(screenElement);
    screenObject.position.set(0, 1.48, -0.995);
    screenObject.scale.set(1.96 / 1280, 1.1 / 720, 1);
    scene.add(screenObject);
    setPortalContainer(screenElement);

    box(0.82, 0.3, 0.46, 0x3d4932, -1.38, 1.06, -0.55, 0.72, 0.18);
    box(0.7, 0.12, 0.02, 0x11160e, -1.38, 1.1, -0.31, 0.85, 0.05);
    for (let index = 0; index < 5; index += 1) {
      box(0.07, 0.05, 0.03, index === 1 ? 0xd7a64c : 0x59654a, -1.62 + index * 0.12, 0.98, -0.295, 0.6, 0.2);
    }
    const dialLeft = cylinder(0.07, 0.05, 0x11140e, -1.62, 1.16, -0.28, 18);
    dialLeft.rotation.x = Math.PI / 2;
    const dialRight = cylinder(0.055, 0.05, 0x11140e, -1.14, 1.16, -0.28, 18);
    dialRight.rotation.x = Math.PI / 2;
    for (let index = 0; index < 7; index += 1) {
      box(0.012, 0.08, 0.012, 0x0a0d08, -1.53 + index * 0.05, 1.06, -0.295, 0.9, 0);
    }

    cylinder(0.16, 0.05, 0x151912, 1.02, 0.97, -0.42, 24);
    box(0.16, 0.2, 0.13, 0x22281d, 1.02, 1.08, -0.42, 0.72, 0.16);
    box(0.12, 0.035, 0.1, 0x59664a, 1.02, 1.18, -0.4, 0.66, 0.14);
    for (let index = 0; index < 6; index += 1) {
      box(0.012, 0.1, 0.012, 0x0a0d08, 0.975 + index * 0.018, 1.09, -0.345, 0.9, 0);
    }

    cable([
      new THREE.Vector3(-1.55, 1.0, -0.72),
      new THREE.Vector3(-1.7, 0.9, -0.85),
      new THREE.Vector3(-1.55, 0.9, -1.2),
      new THREE.Vector3(-0.8, 0.9, -1.45),
    ]);
    cable([
      new THREE.Vector3(1.02, 0.98, -0.5),
      new THREE.Vector3(1.35, 0.9, -0.55),
      new THREE.Vector3(1.5, 0.9, -0.95),
      new THREE.Vector3(1.1, 0.9, -1.35),
    ], 0.014);

    const windowGeometry = new THREE.PlaneGeometry(1.55, 0.95);
    geometries.push(windowGeometry);
    const windowMaterial = new THREE.MeshStandardMaterial({
      color: 0x6f8998,
      emissive: 0x1d2c36,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.05,
    });
    materials.push(windowMaterial);
    const windowPane = new THREE.Mesh(windowGeometry, windowMaterial);
    windowPane.position.set(2.35, 1.95, -2.57);
    scene.add(windowPane);
    box(1.7, 0.08, 0.08, 0x2c3427, 2.35, 1.43, -2.52, 0.8, 0.1);
    box(1.7, 0.08, 0.08, 0x2c3427, 2.35, 2.47, -2.52, 0.8, 0.1);
    box(0.08, 1.1, 0.08, 0x2c3427, 1.53, 1.95, -2.52, 0.8, 0.1);
    box(0.08, 1.1, 0.08, 0x2c3427, 3.17, 1.95, -2.52, 0.8, 0.1);

    const fluorescentMaterial = new THREE.MeshStandardMaterial({
      color: 0xd7e2cf,
      emissive: 0xb9c9ae,
      emissiveIntensity: 0.8,
      roughness: 0.5,
    });
    materials.push(fluorescentMaterial);
    const fluorescentGeometry = new THREE.BoxGeometry(2.1, 0.06, 0.26);
    geometries.push(fluorescentGeometry);
    const fluorescent = new THREE.Mesh(fluorescentGeometry, fluorescentMaterial);
    fluorescent.position.set(0, 3.1, -0.4);
    scene.add(fluorescent);
    box(2.25, 0.08, 0.34, 0x343c2d, 0, 3.16, -0.4, 0.7, 0.2);

    for (let index = 0; index < 3; index += 1) {
      const paperGeometry = new THREE.PlaneGeometry(0.28, 0.36);
      geometries.push(paperGeometry);
      const paperMaterial = new THREE.MeshStandardMaterial({ color: 0x9a9c82, roughness: 0.95, side: THREE.DoubleSide });
      materials.push(paperMaterial);
      const paper = new THREE.Mesh(paperGeometry, paperMaterial);
      paper.rotation.x = -Math.PI / 2;
      paper.rotation.z = -0.18 + index * 0.12;
      paper.position.set(0.55 + index * 0.08, 0.942, -0.25 - index * 0.04);
      paper.receiveShadow = true;
      scene.add(paper);
    }

    const dustGeometry = new THREE.BufferGeometry();
    const dustPositions = new Float32Array(240 * 3);
    for (let index = 0; index < 240; index += 1) {
      dustPositions[index * 3] = (Math.random() - 0.5) * 6;
      dustPositions[index * 3 + 1] = Math.random() * 3;
      dustPositions[index * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    geometries.push(dustGeometry);
    const dustMaterial = new THREE.PointsMaterial({ color: 0x9fb18f, size: 0.012, transparent: true, opacity: 0.28 });
    materials.push(dustMaterial);
    scene.add(new THREE.Points(dustGeometry, dustMaterial));

    const pointer = new THREE.Vector2();
    const onPointerMove = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      cssRenderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    const timer = new THREE.Timer();
    timer.connect(document);
    let frames = 0;
    let sampleStart = performance.now();
    let lastFrame = sampleStart;
    const frameTimes: number[] = [];

    renderer.setAnimationLoop(() => {
      timer.update();
      const delta = Math.min(Math.max(timer.getDelta(), 0), 0.1);
      camera.position.x += (pointer.x * 0.085 - camera.position.x) * Math.min(1, delta * 3.5);
      camera.position.y += (1.55 - pointer.y * 0.035 - camera.position.y) * Math.min(1, delta * 3.5);
      camera.lookAt(pointer.x * 0.035, 1.22 + pointer.y * 0.018, -1.1);
      renderer.render(scene, camera);
      cssRenderer.render(scene, camera);

      const now = performance.now();
      if (frames < 30) frameTimes.push(now - lastFrame);
      lastFrame = now;
      frames += 1;
      if (frames === 30) {
        const elapsed = now - sampleStart;
        const sorted = [...frameTimes].sort((a, b) => a - b);
        setStats({
          fps: Math.round((frames / elapsed) * 1000),
          p95Ms: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
        });
      }
    });

    return () => {
      renderer.setAnimationLoop(null);
      timer.dispose();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      for (const geometry of geometries) geometry.dispose();
      for (const created of materials) created.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      cssRenderer.domElement.remove();
      setPortalContainer(null);
    };
  }, [props.benchmark]);

  if (error) {
    return (
      <main className="three-fallback">
        <p>{error}</p>
        <Workstation {...props} />
      </main>
    );
  }

  return (
    <main className="three-stage">
      <div ref={mountRef} className="three-mount" />
      {portalContainer && createPortal(<Workstation {...props} />, portalContainer)}
      {props.benchmark && (
        <div
          className="three-benchmark"
          data-benchmark
          data-fps={stats.fps}
          data-p95={stats.p95Ms}
          data-draw-calls={stats.drawCalls}
          data-triangles={stats.triangles}
        >
          <span>THREE.JS FEASIBILITY</span>
          <strong>{stats.fps} FPS</strong>
          <small>P95 {stats.p95Ms} ms // {stats.drawCalls} calls // {stats.triangles} tris</small>
        </div>
      )}
    </main>
  );
}
