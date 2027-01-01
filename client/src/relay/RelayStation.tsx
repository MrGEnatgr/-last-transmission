import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ChannelId, PublicTransmission } from '@dead-air/shared';
import { PlayerController } from './PlayerController.js';
import type { ControllerInput } from './PlayerController.js';
import { InputManager } from './input.js';
import type { LookMethod } from './input.js';
import { createCollisionWorld } from './collision.js';
import type { CollisionWorld } from './collision.js';
import { RELAY_LAYOUT } from './layout.js';
import { buildBlockoutScene } from './SceneBuilder.js';
import { InteractionSystem } from './InteractionSystem.js';
import type { RelayDisplayState } from './Displays.js';
import { EncounterDirector } from './EncounterDirector.js';
import type { EncounterSnapshot } from './EncounterDirector.js';
import { RelayRadioPanel } from './RelayRadioPanel.js';
import { useGameSession } from '../hooks/useGameSession.js';
import { usePushToTalk } from '../voice/usePushToTalk.js';

interface RelayStationProps {
  benchmark?: boolean;
}

interface RelayDebugState {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
  lookMethod: LookMethod;
  flashlight: boolean;
  paused: boolean;
  started: boolean;
  workstation: boolean;
  encounter: EncounterSnapshot['phase'];
  power: RelayDisplayState['power'];
}

interface RelayStats {
  fps: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  physicsMs: number;
  submitMs: number;
  firstFrameMs: number;
  heapMb: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

declare global {
  interface Window {
    __relay?: {
      controller: PlayerController;
      input: InputManager;
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      getState: () => RelayDebugState;
      getEncounter: () => EncounterSnapshot;
    };
  }
}

export function RelayStation({ benchmark = false }: RelayStationProps) {
  const session = useGameSession();
  const directorRef = useRef(new EncounterDirector());
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [lookMethod, setLookMethod] = useState<LookMethod>('keyboard');
  const [flashlight, setFlashlight] = useState(false);
  const [focusLabel, setFocusLabel] = useState<string | null>(null);
  const [lastInteraction, setLastInteraction] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState(0.0022);
  const [fov, setFov] = useState(68);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [renderScale, setRenderScale] = useState<'auto' | 'high' | 'low'>('auto');
  const [workstation, setWorkstation] = useState(false);
  const [encounter, setEncounter] = useState<EncounterSnapshot>(directorRef.current.snapshot);
  const [localLine, setLocalLine] = useState<PublicTransmission | null>(null);
  const [localReceiving, setLocalReceiving] = useState(false);
  const [relayError, setRelayError] = useState<string | null>(null);
  const [relaySync, setRelaySync] = useState<'idle' | 'pending' | 'confirmed' | 'failed'>('idle');
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const workstationRef = useRef(false);
  const localReceivingRef = useRef(false);
  const [debug, setDebug] = useState<RelayDebugState>({
    x: 3,
    z: 2,
    yaw: 0,
    pitch: 0,
    speed: 0,
    lookMethod: 'keyboard',
    flashlight: false,
    paused: false,
    started: false,
    workstation: false,
    encounter: 'idle',
    power: 'normal',
  });
  const [stats, setStats] = useState<RelayStats>({
    fps: 0,
    p50Ms: 0,
    p95Ms: 0,
    p99Ms: 0,
    physicsMs: 0,
    submitMs: 0,
    firstFrameMs: 0,
    heapMb: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
  });
  const startedRef = useRef(false);
  const pausedRef = useRef(true);
  const flashlightRef = useRef(false);
  const controllerRef = useRef<PlayerController | null>(null);
  const inputRef = useRef<InputManager | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const flashlightLightRef = useRef<THREE.SpotLight | null>(null);
  const softwareRendererRef = useRef(false);
  const relaySyncInFlightRef = useRef(false);
  const relaySyncGenerationRef = useRef(0);
  const sceneApiRef = useRef<{
    enterWorkstation: () => void;
    exitWorkstation: () => void;
    reset: () => void;
    startBenchmark: () => void;
  } | null>(null);

  const submitTransmission = useCallback(async (text: string) => {
    await session.send(text);
    const phase = directorRef.current.snapshot.phase;
    if ((phase === 'promise' || phase === 'promise-pending') && /\bpromise\b|\bi will\b|\bi'll\b|trust me/i.test(text)) {
      directorRef.current.confirmPromise(true);
      setEncounter(directorRef.current.snapshot);
    }
  }, [session.send]);

  const controller = usePushToTalk({
    onSubmit: submitTransmission,
    disabled: !workstation || paused || !session.poweredOn || session.receiving || localReceiving || session.busy,
    sessionId: () => session.state?.sessionId ?? null,
  });
  const controllerResetRef = useRef<() => void>(() => undefined);
  controllerResetRef.current = controller.reset;

  const syncRelayPower = useCallback(async () => {
    if (relaySyncInFlightRef.current) return false;
    relaySyncInFlightRef.current = true;
    const generation = relaySyncGenerationRef.current;
    setRelaySync('pending');
    setRelayError(null);
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        if (generation !== relaySyncGenerationRef.current) return false;
        try {
          const restored = await sessionRef.current.restoreRelayPower();
          if (generation !== relaySyncGenerationRef.current) return false;
          if (restored) {
            directorRef.current.confirmRelaySync();
            setEncounter(directorRef.current.snapshot);
            setRelaySync('confirmed');
            return true;
          }
        } catch {
          // Retry the idempotent restoration event with bounded backoff.
        }
        if (attempt < 2) await new Promise((resolve) => window.setTimeout(resolve, 350 * (attempt + 1)));
      }
      if (generation === relaySyncGenerationRef.current) {
        setRelaySync('failed');
        setRelayError('Channel 05 synchronization failed. Retry from the workstation.');
      }
      return false;
    } finally {
      relaySyncInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const initStartedAt = performance.now();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      mount.innerHTML = '<p class="relay-error">WebGL2 is unavailable. The existing workstation remains playable.</p>';
      return;
    }
    const gl = renderer.getContext();
    const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = rendererInfo ? String(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const softwareRenderer = /swiftshader|llvmpipe|software/i.test(rendererName);
    softwareRendererRef.current = softwareRenderer;
    renderer.setPixelRatio(softwareRenderer ? 0.5 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = 'relay-canvas';
    renderer.domElement.setAttribute('aria-label', 'Relay Station 04 first-person view');
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const blockout = buildBlockoutScene();
    const scene = blockout.scene;
    const camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.05, 60);
    camera.rotation.order = 'YXZ';
    scene.add(camera);
    cameraRef.current = camera;
    const interaction = new InteractionSystem(camera, blockout.interactives, blockout.occluders);

    const flashlightLight = new THREE.SpotLight(0xffe6b8, 0, 18, Math.PI / 7, 0.55, 1.4);
    flashlightLight.position.set(0.12, -0.08, 0);
    flashlightLight.target.position.set(0, 0, -1);
    flashlightLight.castShadow = false;
    flashlightLight.shadow.mapSize.set(512, 512);
    flashlightLight.shadow.bias = -0.0005;
    camera.add(flashlightLight);
    camera.add(flashlightLight.target);
    flashlightLightRef.current = flashlightLight;

    const controller = new PlayerController({ x: RELAY_LAYOUT.points.radio.x, z: RELAY_LAYOUT.points.radio.z });
    controllerRef.current = controller;
    let world: CollisionWorld = createCollisionWorld(RELAY_LAYOUT, false);
    let shutterCollisionOpen = false;
    const pause = () => {
      if (!startedRef.current) return;
      pausedRef.current = true;
      input.setEnabled(false);
      input.releasePointerLock();
      controllerResetRef.current();
      sessionRef.current.suspendSpeech();
      localReceivingRef.current = false;
      setLocalReceiving(false);
      setPaused(true);
      setDebug((current) => ({ ...current, paused: true }));
    };
    const input = new InputManager(renderer.domElement, pause);
    inputRef.current = input;

    const timer = new THREE.Timer();
    timer.connect(document);
    let accumulator = 0;
    let lastHudUpdate = 0;
    let frames = 0;
    let firstFrameMs = 0;
    let sampleStart = performance.now();
    let lastFrame = sampleStart;
    let bobTime = 0;
    let elapsed = 0;
    let interactionAccumulator = 0;
    let focusTarget: ReturnType<InteractionSystem['update']> = null;
    let audioAccumulator = 0;
    let breathElapsed = 0;
    let encounterAccumulator = 0;
    const audioRaycaster = new THREE.Raycaster();
    const radioEmitter = new THREE.Vector3(3.62, 1.2, 0.57);
    const audioDirection = new THREE.Vector3();
    const operatingPosition = new THREE.Vector3(3.55, controller.eyeHeight, 1.55);
    const savedPose = { current: null as null | { x: number; z: number; yaw: number; pitch: number } };
    const cameraTransition = {
      current: null as null | {
        fromPosition: THREE.Vector3;
        toPosition: THREE.Vector3;
        fromYaw: number;
        toYaw: number;
        fromPitch: number;
        toPitch: number;
        elapsed: number;
      },
    };
    const frameTimes: number[] = [];
    const physicsTimes: number[] = [];
    const submitTimes: number[] = [];
    const fixedStep = 1 / 60;
    const displayState: RelayDisplayState = {
      power: 'normal',
      frequency: 121.525,
      signal: 0.72,
      shutterOpen: false,
      radioActive: false,
      channel: '02',
    };

    const enterWorkstation = () => {
      if (workstationRef.current) return;
      savedPose.current = {
        x: controller.position.x,
        z: controller.position.z,
        yaw: controller.yaw,
        pitch: controller.pitch,
      };
      cameraTransition.current = {
        fromPosition: camera.position.clone(),
        toPosition: operatingPosition.clone(),
        fromYaw: controller.yaw,
        toYaw: 0,
        fromPitch: controller.pitch,
        toPitch: -0.22,
        elapsed: 0,
      };
      workstationRef.current = true;
      controller.position = { x: operatingPosition.x, z: operatingPosition.z };
      controller.velocity = { x: 0, z: 0 };
      setWorkstation(true);
    };

    const exitWorkstation = () => {
      if (!workstationRef.current) return;
      const saved = savedPose.current;
      cameraTransition.current = {
        fromPosition: camera.position.clone(),
        toPosition: new THREE.Vector3(saved?.x ?? controller.position.x, controller.eyeHeight, saved?.z ?? controller.position.z),
        fromYaw: controller.yaw,
        toYaw: saved?.yaw ?? controller.yaw,
        fromPitch: controller.pitch,
        toPitch: saved?.pitch ?? controller.pitch,
        elapsed: 0,
      };
      workstationRef.current = false;
      if (saved) controller.position = { x: saved.x, z: saved.z };
      controller.velocity = { x: 0, z: 0 };
      setWorkstation(false);
    };

    const handleEncounterEvents = () => {
      const radio = sessionRef.current.getRadioAudio();
      for (const event of directorRef.current.drainEvents()) {
        if (event.type === 'line') {
          setLocalLine({
            id: `relay-${performance.now()}-${event.text.slice(0, 8)}`,
            channelId: sessionRef.current.selectedChannel,
            speaker: event.speaker === 'mercer' ? 'survivor' : 'system',
            survivorId: event.speaker === 'mercer' ? 'mercer' : null,
            text: event.text,
            timestamp: Date.now(),
          });
          if (event.speaker === 'mercer') {
            sessionRef.current.cancelSpeech();
            localReceivingRef.current = true;
            setLocalReceiving(true);
            radio.speak(event.text, 'mercer', {
              onEnd: () => {
                localReceivingRef.current = false;
                setLocalReceiving(false);
              },
              onError: () => {
                localReceivingRef.current = false;
                setLocalReceiving(false);
              },
            });
          }
        } else if (event.type === 'power') {
          displayState.power = event.state;
        } else if (event.type === 'shutter') {
          blockout.setShutterOpen(event.open);
          if (event.open) {
            shutterCollisionOpen = false;
            blockout.setBreakerOn(true);
            radio.playEquipment('breaker');
            void syncRelayPower();
          } else {
            world = createCollisionWorld(RELAY_LAYOUT, false);
            shutterCollisionOpen = false;
          }
        } else if (event.type === 'horror') {
          radio.playHorrorPulse();
        }
      }
      setEncounter(directorRef.current.snapshot);
    };

    sceneApiRef.current = {
      enterWorkstation,
      exitWorkstation,
      reset() {
        workstationRef.current = false;
        savedPose.current = null;
        cameraTransition.current = null;
        displayState.power = 'normal';
        displayState.channel = '02';
        displayState.frequency = 121.525;
        displayState.shutterOpen = false;
        blockout.setShutterOpen(false);
        blockout.setBreakerOn(false);
        world = createCollisionWorld(RELAY_LAYOUT, false);
        shutterCollisionOpen = false;
        setWorkstation(false);
      },
      startBenchmark() {
        frames = 0;
        firstFrameMs = 0;
        sampleStart = performance.now();
        lastFrame = sampleStart;
        frameTimes.length = 0;
        physicsTimes.length = 0;
        submitTimes.length = 0;
      },
    };

    const movementInput = (): ControllerInput => ({
      forward: input.isHeld('forward'),
      backward: input.isHeld('backward'),
      left: input.isHeld('left'),
      right: input.isHeld('right'),
      hurry: input.isHeld('hurry'),
    });

    renderer.setAnimationLoop(() => {
      timer.update();
      const rawDt = Math.max(timer.getDelta(), 0);
      const dt = Math.min(rawDt, 0.1);
      elapsed += dt;
      const physicsStartedAt = performance.now();
      if (startedRef.current && !pausedRef.current) {
        input.poll(dt);
        const look = input.consumeLookDelta();
        controller.addLook(look.x, look.y);
        if (workstationRef.current) {
          controller.yaw = Math.max(-0.5, Math.min(0.5, controller.yaw));
          controller.pitch = Math.max(-0.58, Math.min(0.12, controller.pitch));
        } else if (!cameraTransition.current && input.consumePressed('halfTurn')) {
          controller.halfTurn();
        }
        if (input.consumePressed('flashlight')) {
          flashlightRef.current = !flashlightRef.current;
          flashlightLight.intensity = flashlightRef.current ? 26 : 0;
          setFlashlight(flashlightRef.current);
        }
        if (input.consumePressed('workstation')) {
          if (workstationRef.current) {
            input.releasePointerLock();
            window.setTimeout(() => textInputRef.current?.focus(), 0);
          } else if (Math.hypot(controller.position.x - RELAY_LAYOUT.points.radio.x, controller.position.z - RELAY_LAYOUT.points.radio.z) < 2.2) {
            enterWorkstation();
          }
        }
        if (input.consumePressed('interact')) {
          if (workstationRef.current) {
            exitWorkstation();
          } else {
            const target = interaction.getTarget();
            if (target) {
              setLastInteraction(target.label);
              if (target.id === 'radio' || target.id === 'microphone' || target.id === 'keyboard') {
                enterWorkstation();
              } else if (target.id === 'breaker') {
                if (!directorRef.current.restorePower()) setLastInteraction('Breaker already engaged');
                handleEncounterEvents();
              } else if (target.id === 'bunk-phone') {
                directorRef.current.inspectPhone();
                sessionRef.current.getRadioAudio().playEquipment('phone');
                handleEncounterEvents();
              } else if (target.id === 'lamp' || target.id === 'cassette') {
                sessionRef.current.getRadioAudio().playEquipment(target.id);
              }
            }
          }
        }
        if (!workstationRef.current && !cameraTransition.current) {
          accumulator += dt;
          let steps = 0;
          while (accumulator >= fixedStep && steps < 6) {
            const result = controller.step(fixedStep, movementInput(), world);
            if (result.footstep) sessionRef.current.getRadioAudio().playFootstep(controller.position.z > 4 ? 'metal' : 'floor');
            accumulator -= fixedStep;
            steps += 1;
          }
        } else {
          accumulator = 0;
        }
      } else {
        accumulator = 0;
      }
      if (frames < 60) physicsTimes.push(performance.now() - physicsStartedAt);

      if (cameraTransition.current && !pausedRef.current) {
        const transition = cameraTransition.current;
        transition.elapsed += dt;
        const t = Math.min(1, transition.elapsed / 0.42);
        const eased = t * t * (3 - 2 * t);
        camera.position.lerpVectors(transition.fromPosition, transition.toPosition, eased);
        controller.yaw = transition.fromYaw + (transition.toYaw - transition.fromYaw) * eased;
        controller.pitch = transition.fromPitch + (transition.toPitch - transition.fromPitch) * eased;
        if (t >= 1) cameraTransition.current = null;
      } else {
        camera.position.set(controller.position.x, controller.eyeHeight, controller.position.z);
        if (!controller.reducedMotion && controller.speed > 0.1) {
          bobTime += dt * controller.speed * 4.2;
          camera.position.y += Math.sin(bobTime) * 0.008;
        }
      }
      camera.rotation.set(controller.pitch, controller.yaw, 0, 'YXZ');

      const radio = sessionRef.current.getRadioAudio();
      radio.setSpatialListener(camera.position.x, camera.position.y, camera.position.z, -Math.sin(controller.yaw), -Math.cos(controller.yaw));
      radio.setRadioEmitter(radioEmitter.x, radioEmitter.y, radioEmitter.z);
      audioAccumulator += dt;
      if (audioAccumulator >= 0.2) {
        audioAccumulator = 0;
        audioDirection.subVectors(radioEmitter, camera.position);
        const distance = audioDirection.length();
        audioDirection.normalize();
        audioRaycaster.set(camera.position, audioDirection);
        audioRaycaster.far = Math.max(0, distance - 0.25);
        const occluded = audioRaycaster.intersectObjects(blockout.occluders, true).length > 0;
        const gain = Math.max(0.12, Math.min(1, 1 / (1 + distance * 0.18))) * (occluded ? 0.5 : 1);
        radio.setRadioAudibility(gain, occluded);
      }

      if (startedRef.current && !pausedRef.current) {
        directorRef.current.update(Math.min(rawDt, 0.5), controller.position, workstationRef.current);
        handleEncounterEvents();
        encounterAccumulator += dt;
        if (encounterAccumulator >= 0.25) {
          encounterAccumulator = 0;
          setEncounter(directorRef.current.snapshot);
        }
        breathElapsed += dt;
        if (breathElapsed > (displayState.power === 'normal' ? 7 : 4.2)) {
          breathElapsed = 0;
          if (controller.speed < 0.1) radio.playBreath();
        }
      }

      displayState.channel = sessionRef.current.selectedChannel;
      displayState.frequency = { '01': 121.5, '02': 121.525, '03': 122.25, '04': 123.975, '05': 130.125 }[sessionRef.current.selectedChannel];
      displayState.signal = sessionRef.current.selectedChannel === '05' ? 0.86 : 0.72;
      displayState.radioActive = sessionRef.current.receiving || localReceivingRef.current;
      interactionAccumulator += dt;
      if (interactionAccumulator >= 0.1) {
        interactionAccumulator = 0;
        focusTarget = interaction.update();
        setFocusLabel(focusTarget?.label ?? null);
      }
      blockout.update(pausedRef.current ? 0 : dt, elapsed, displayState);
      if (displayState.shutterOpen && !shutterCollisionOpen && blockout.isShutterClear()) {
        world = createCollisionWorld(RELAY_LAYOUT, true);
        shutterCollisionOpen = true;
      }
      const submitStartedAt = performance.now();
      renderer.render(scene, camera);
      const submitMs = performance.now() - submitStartedAt;
      if (frames < 60) submitTimes.push(submitMs);
      if (frames === 0) firstFrameMs = performance.now() - initStartedAt;

      const now = performance.now();
      if (startedRef.current && now - lastHudUpdate > 100) {
        lastHudUpdate = now;
        const state: RelayDebugState = {
          x: controller.position.x,
          z: controller.position.z,
          yaw: controller.yaw,
          pitch: controller.pitch,
          speed: controller.speed,
          lookMethod: input.lookMethod,
          flashlight: flashlightRef.current,
          paused: pausedRef.current,
          started: startedRef.current,
          workstation: workstationRef.current,
          encounter: directorRef.current.snapshot.phase,
          power: displayState.power,
        };
        setDebug(state);
        setLookMethod(input.lookMethod);
      }

      if (frames < 60) frameTimes.push(now - lastFrame);
      lastFrame = now;
      frames += 1;
      if (frames === 60) {
        const sampleElapsed = now - sampleStart;
        const sorted = [...frameTimes].sort((a, b) => a - b);
        const sortedPhysics = [...physicsTimes].sort((a, b) => a - b);
        const sortedSubmit = [...submitTimes].sort((a, b) => a - b);
        const percentile = (values: number[], ratio: number) => values.length
          ? Math.round(values[Math.min(values.length - 1, Math.floor(values.length * ratio))] * 10) / 10
          : 0;
        const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
        setStats({
          fps: Math.round((frames / sampleElapsed) * 1000),
          p50Ms: percentile(sorted, 0.5),
          p95Ms: percentile(sorted, 0.95),
          p99Ms: percentile(sorted, 0.99),
          physicsMs: percentile(sortedPhysics, 0.95),
          submitMs: percentile(sortedSubmit, 0.95),
          firstFrameMs: Math.round(firstFrameMs),
          heapMb: memory ? Math.round(memory.usedJSHeapSize / 1048576) : 0,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        });
      }
    });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    if (import.meta.env.DEV) {
      window.__relay = {
        controller,
        input,
        renderer,
        scene,
        getState: () => ({
          x: controller.position.x,
          z: controller.position.z,
          yaw: controller.yaw,
          pitch: controller.pitch,
          speed: controller.speed,
          lookMethod: input.lookMethod,
          flashlight: flashlightRef.current,
          paused: pausedRef.current,
          started: startedRef.current,
          workstation: workstationRef.current,
          encounter: directorRef.current.snapshot.phase,
          power: displayState.power,
        }),
        getEncounter: () => directorRef.current.snapshot,
      };
    }

    return () => {
      window.removeEventListener('resize', onResize);
      input.dispose();
      timer.dispose();
      renderer.setAnimationLoop(null);
      blockout.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rendererRef.current = null;
      controllerRef.current = null;
      inputRef.current = null;
      cameraRef.current = null;
      if (window.__relay) delete window.__relay;
    };
  }, []);

  useEffect(() => {
    if (controllerRef.current) {
      controllerRef.current.sensitivity = sensitivity;
      controllerRef.current.reducedMotion = reducedMotion;
    }
    if (cameraRef.current) {
      cameraRef.current.fov = fov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [sensitivity, fov, reducedMotion]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const ratio = renderScale === 'high'
      ? Math.min(window.devicePixelRatio, 1.5)
      : renderScale === 'low'
        ? softwareRendererRef.current ? 0.35 : 0.75
        : softwareRendererRef.current ? 0.5 : Math.min(window.devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
  }, [renderScale]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!workstation || paused || session.busy || session.receiving || localReceiving) return;
      if (controller.phase === 'receiving' || controller.phase === 'processing') return;
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
      const channel = `0${event.key}` as ChannelId;
      if (!['01', '02', '03', '04', '05'].includes(channel)) return;
      if (channel === '05' && !encounter.fifthRevealed) return;
      event.preventDefault();
      session.selectChannel(channel);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workstation, paused, session.busy, session.receiving, localReceiving, controller.phase, encounter.fifthRevealed, session.selectChannel]);

  useEffect(() => {
    if (workstation && encounter.phase === 'promise') inputRef.current?.releasePointerLock();
  }, [encounter.phase, workstation]);

  const begin = async () => {
    if (session.busy) return;
    setRelayError(null);
    setRelaySync('idle');
    const ready = await session.powerOn({ relayEncounter: true });
    if (!ready) return;
    directorRef.current = new EncounterDirector();
    directorRef.current.start();
    setEncounter(directorRef.current.snapshot);
    startedRef.current = true;
    pausedRef.current = false;
    setStarted(true);
    setPaused(false);
    inputRef.current?.setEnabled(true);
    sceneApiRef.current?.startBenchmark();
    await inputRef.current?.requestPointerLock();
  };

  const resume = async () => {
    pausedRef.current = false;
    setPaused(false);
    session.resumeSpeech();
    inputRef.current?.setEnabled(true);
    await inputRef.current?.requestPointerLock();
  };

  const restart = async () => {
    if (!session.state || session.busy) return;
    const restarted = await session.restart();
    if (!restarted) return;
    relaySyncGenerationRef.current += 1;
    controller.reset();
    controllerRef.current?.reset({ x: RELAY_LAYOUT.points.radio.x, z: RELAY_LAYOUT.points.radio.z }, 0);
    flashlightRef.current = false;
    if (flashlightLightRef.current) flashlightLightRef.current.intensity = 0;
    setFlashlight(false);
    setLocalLine(null);
    setRelayError(null);
    setRelaySync('idle');
    sceneApiRef.current?.reset();
    directorRef.current = new EncounterDirector();
    directorRef.current.start();
    setEncounter(directorRef.current.snapshot);
    await resume();
    sceneApiRef.current?.startBenchmark();
  };

  const choosePromise = async (made: boolean) => {
    void inputRef.current?.requestPointerLock();
    if (!made) {
      directorRef.current.confirmPromise(false);
      setEncounter(directorRef.current.snapshot);
      return;
    }
    directorRef.current.requestPromise();
    setEncounter(directorRef.current.snapshot);
    setRelayError(null);
    try {
      session.selectChannel('02');
      await session.send("I'll stay on the radio.");
      directorRef.current.confirmPromise(true);
    } catch {
      directorRef.current.confirmPromise(false);
    } finally {
      setEncounter(directorRef.current.snapshot);
    }
  };

  return (
    <main
      className="relay-shell"
      data-testid="relay-shell"
      data-started={started}
      data-paused={paused}
      data-focus={focusLabel ?? ''}
      data-workstation={workstation}
      data-encounter={encounter.phase}
      data-power={encounter.power}
      data-relay-sync={relaySync}
    >
      <div ref={mountRef} className="relay-mount" />
      <div className="relay-vignette" />
      {started && !paused && (
        <div className="relay-hud">
          {!workstation && <div className="relay-crosshair" />}
          {focusLabel && <div className="relay-prompt"><kbd>E</kbd> {focusLabel}</div>}
          <div className="relay-status">
            <span>RELAY 04 // NIGHT SHIFT</span>
            <strong>{lookMethod.toUpperCase()} LOOK</strong>
            <small>X {debug.x.toFixed(2)} / Z {debug.z.toFixed(2)} // {debug.speed.toFixed(1)} m/s</small>
            <small>F {flashlight ? 'TORCH ON' : 'TORCH OFF'} // ESC PAUSE</small>
            <small>POWER {encounter.power.toUpperCase()} // {encounter.objective.toUpperCase()}</small>
            {lastInteraction && <small>LAST // {lastInteraction.toUpperCase()}</small>}
          </div>
          <div className="relay-controls">WASD MOVE // SHIFT HURRY // E INTERACT // F TORCH // Q HALF-TURN // TAB WORKSTATION</div>
        </div>
      )}
      {workstation && !paused && (
        <RelayRadioPanel
          state={session.state}
          selectedChannel={session.selectedChannel}
          fifthRevealed={encounter.fifthRevealed}
          controller={controller}
          receiving={session.receiving || localReceiving}
          busy={session.busy}
          error={relayError ?? session.error}
          localLine={localLine}
          promiseChoice={encounter.phase === 'promise' || encounter.phase === 'promise-pending'}
          promisePending={encounter.phase === 'promise-pending'}
          relaySync={relaySync}
          inputRef={textInputRef}
          onSelectChannel={session.selectChannel}
          onPromise={(made) => void choosePromise(made)}
          onRetrySync={() => void syncRelayPower()}
          onClearError={() => { setRelayError(null); session.clearError(); }}
        />
      )}
      {!started && (
        <section className="relay-start" role="dialog" aria-label="Begin Relay 04 shift">
          <span>STUDIO RESERVE PRODUCTION // DEAD AIR</span>
          <h1>RELAY 04</h1>
          <p>17 JULY 1998 // VESPER LINK</p>
          <p className="relay-start-copy">The radio is your only connection. The station around you is not as empty as it looks.</p>
          <button type="button" onClick={() => void begin()} disabled={session.busy}>{session.busy ? 'ESTABLISHING LINK…' : 'BEGIN SHIFT'}</button>
          {(session.error || relayError) && <p className="relay-error" role="alert">{relayError ?? session.error}</p>}
          <small>Click to capture the mouse. If capture is unavailable, drag to look and use arrow keys or Q to turn.</small>
        </section>
      )}
      {paused && started && (
        <section className="relay-pause" role="dialog" aria-label="Paused">
          <span>RELAY 04 // PAUSED</span>
          <h2>SHIFT PAUSED</h2>
          <label>MOUSE SENSITIVITY <input type="range" min="0.0008" max="0.005" step="0.0001" value={sensitivity} onChange={(event) => setSensitivity(Number(event.target.value))} /></label>
          <label>FIELD OF VIEW <input type="range" min="55" max="85" step="1" value={fov} onChange={(event) => setFov(Number(event.target.value))} /></label>
          <label className="relay-check"><input type="checkbox" checked={reducedMotion} onChange={(event) => setReducedMotion(event.target.checked)} /> REDUCED MOTION</label>
          <label>RENDER SCALE <select value={renderScale} onChange={(event) => setRenderScale(event.target.value as typeof renderScale)}><option value="auto">AUTO</option><option value="high">HIGH</option><option value="low">LOW</option></select></label>
          <button type="button" onClick={() => void resume()}>RESUME SHIFT</button>
          <button type="button" onClick={() => void restart()} disabled={session.busy}>RESTART SHIFT</button>
          <a href="/">RETURN TO WORKSTATION</a>
        </section>
      )}
      {benchmark && (
        <div
          className="relay-benchmark"
          data-benchmark
          data-fps={stats.fps}
          data-p50={stats.p50Ms}
          data-p95={stats.p95Ms}
          data-p99={stats.p99Ms}
          data-physics-ms={stats.physicsMs}
          data-submit-ms={stats.submitMs}
          data-first-frame-ms={stats.firstFrameMs}
          data-heap-mb={stats.heapMb}
          data-draw-calls={stats.drawCalls}
          data-triangles={stats.triangles}
          data-geometries={stats.geometries}
          data-textures={stats.textures}
        >
          <span>RELAY 04 // SOFTWARE-WEBGL PROFILE</span>
          <strong>{stats.fps} FPS</strong>
          <small>P95 {stats.p95Ms} ms // {stats.drawCalls} calls // {stats.triangles} tris</small>
        </div>
      )}
    </main>
  );
}
