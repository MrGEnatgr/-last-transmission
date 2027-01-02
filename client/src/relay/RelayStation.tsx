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
import { buildV3Scene } from './V3Scene.js';
import { PlayerStateMachine } from './PlayerStateMachine.js';
import type { PlayerState } from './PlayerStateMachine.js';
import { CircuitPanel, CIRCUIT_ORDER } from './CircuitPanel.js';
import type { CircuitId } from './CircuitPanel.js';
import { InteractionSystem } from './InteractionSystem.js';
import type { RelayDisplayState } from './Displays.js';
import { EncounterDirector } from './EncounterDirector.js';
import type { EncounterSnapshot } from './EncounterDirector.js';
import { PerformanceMonitor } from './PerformanceMonitor.js';
import type { PerformanceSnapshot } from './PerformanceMonitor.js';
import { HorrorDirector } from './HorrorDirector.js';
import type { HorrorDirectorSnapshot, HorrorEncounterEvent, HorrorSignals } from './HorrorDirector.js';
import { HorrorSignalTracker, isDirectionVisible } from './HorrorSignalTracker.js';
import { HorrorEncounterRuntime } from './HorrorEncounterRuntime.js';
import type { HorrorCue } from './HorrorEncounterRuntime.js';
import { EnvironmentalEventScheduler } from './EnvironmentalEventScheduler.js';
import { DemoDirector } from './DemoDirector.js';
import type { DemoSnapshot } from './DemoDirector.js';
import { PausableTimers } from './PausableTimers.js';
import { loadRelaySettings, saveRelaySettings } from './RelaySettings.js';
import { directionalCaption as describeDirection } from './DirectionalCaption.js';
import { DEFAULT_BUS_VOLUMES } from '../audio/mixer.js';
import type { AudioBus } from '../audio/mixer.js';
import { RelayRadioPanel } from './RelayRadioPanel.js';
import { useGameSession } from '../hooks/useGameSession.js';
import { usePushToTalk } from '../voice/usePushToTalk.js';

interface RelayStationProps {
  benchmark?: boolean;
  demo?: boolean;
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
  playerState: PlayerState;
  breakerOpen: boolean;
  airlockOpen: boolean;
  encounter: EncounterSnapshot['phase'];
  power: RelayDisplayState['power'];
}

interface RelayStats extends PerformanceSnapshot {
  firstFrameMs: number;
  heapMb: number;
  resolution: string;
  devicePixelRatio: number;
  preset: 'low' | 'medium' | 'high';
  rendererName: string;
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
      getHorror: () => HorrorDirectorSnapshot;
      restoreHorror: (snapshot: HorrorDirectorSnapshot) => void;
      getHorrorRuntime: () => ReturnType<HorrorEncounterRuntime['snapshot']>;
      getDemo: () => DemoSnapshot | null;
      setView: (view: { x: number; z: number; yaw?: number; pitch?: number }) => void;
      lookAt: (x: number, y: number, z: number) => void;
      sit: () => void;
      stand: () => void;
      setFlashlight: (on: boolean) => void;
      advanceEncounter: (seconds: number) => void;
      resetEncounter: () => void;
      startBenchmark: () => void;
      exportBenchmark: () => string;
    };
  }
}

export function RelayStation({ benchmark = false, demo = false }: RelayStationProps) {
  const session = useGameSession();
  const directorRef = useRef(new EncounterDirector());
  const horrorDirectorRef = useRef(new HorrorDirector());
  const horrorSignalTrackerRef = useRef(new HorrorSignalTracker());
  const horrorRuntimeRef = useRef(new HorrorEncounterRuntime());
  const horrorCueHandlerRef = useRef<(cues: HorrorCue[]) => void>(() => undefined);
  const environmentalSchedulerRef = useRef(new EnvironmentalEventScheduler());
  const demoDirectorRef = useRef(new DemoDirector());
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [lookMethod, setLookMethod] = useState<LookMethod>('keyboard');
  const [flashlight, setFlashlight] = useState(false);
  const [focusLabel, setFocusLabel] = useState<string | null>(null);
  const [lastInteraction, setLastInteraction] = useState<string | null>(null);
  const [initialSettings] = useState(loadRelaySettings);
  const [sensitivity, setSensitivity] = useState(initialSettings.sensitivity);
  const [fov, setFov] = useState(initialSettings.fov);
  const [reducedMotion, setReducedMotion] = useState(initialSettings.reducedMotion);
  const [renderScale, setRenderScale] = useState<'low' | 'medium' | 'high'>(initialSettings.renderScale);
  const [headBob, setHeadBob] = useState(initialSettings.headBob);
  const [cameraSway, setCameraSway] = useState(initialSettings.cameraSway);
  const [flashingReduction, setFlashingReduction] = useState(initialSettings.flashingReduction);
  const [subtitles, setSubtitles] = useState(initialSettings.subtitles);
  const [directionalCaptions, setDirectionalCaptions] = useState(initialSettings.directionalCaptions);
  const [busVolumes, setBusVolumes] = useState<Record<AudioBus, number>>(initialSettings.busVolumes);
  const [directionalCaption, setDirectionalCaption] = useState<string | null>(null);
  const sensitivityRef = useRef(sensitivity);
  const headBobRef = useRef(headBob);
  const cameraSwayRef = useRef(cameraSway);
  const directionalCaptionsRef = useRef(directionalCaptions);
  sensitivityRef.current = sensitivity;
  headBobRef.current = headBob;
  cameraSwayRef.current = cameraSway;
  directionalCaptionsRef.current = directionalCaptions;
  const renderScaleRef = useRef(renderScale);
  renderScaleRef.current = renderScale;
  const [assetReady, setAssetReady] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [breakerOpen, setBreakerOpen] = useState(false);
  const [logbookOpen, setLogbookOpen] = useState(false);
  const [decisionDeferred, setDecisionDeferred] = useState(false);
  const [operatorLog, setOperatorLog] = useState<readonly { id: string; text: string }[]>([]);
  const [workstation, setWorkstation] = useState(false);
  const [encounter, setEncounter] = useState<EncounterSnapshot>(directorRef.current.snapshot);
  const [horror, setHorror] = useState<HorrorDirectorSnapshot>(horrorDirectorRef.current.snapshot());
  const [lastHorrorEvent, setLastHorrorEvent] = useState<HorrorEncounterEvent | null>(null);
  const [horrorChoice, setHorrorChoice] = useState<string | null>(null);
  const [horrorOutcome, setHorrorOutcome] = useState<'looked' | 'refused' | null>(null);
  const [demoSnapshot, setDemoSnapshot] = useState<DemoSnapshot | null>(null);
  const [localLine, setLocalLine] = useState<PublicTransmission | null>(null);
  const [horrorLines, setHorrorLines] = useState<PublicTransmission[]>([]);
  const [localReceiving, setLocalReceiving] = useState(false);
  const [relayError, setRelayError] = useState<string | null>(null);
  const [relaySync, setRelaySync] = useState<'idle' | 'pending' | 'confirmed' | 'failed'>('idle');
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const workstationRef = useRef(false);
  const breakerOpenRef = useRef(false);
  const localReceivingRef = useRef(false);
  const [debug, setDebug] = useState<RelayDebugState>({
    x: RELAY_LAYOUT.points.radio.x,
    z: RELAY_LAYOUT.points.radio.z,
    yaw: 0,
    pitch: 0,
    speed: 0,
    lookMethod: 'keyboard',
    flashlight: false,
    paused: false,
    started: false,
    workstation: false,
    playerState: 'STANDING',
    breakerOpen: false,
    airlockOpen: false,
    encounter: 'idle',
    power: 'normal',
  });
  const [stats, setStats] = useState<RelayStats>({
    frames: 0,
    averageFrameMs: 0,
    fps: 0,
    p50Ms: 0,
    p95Ms: 0,
    p99Ms: 0,
    onePercentLowFps: 0,
    p95PhysicsMs: 0,
    p95SubmitMs: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    firstFrameMs: 0,
    heapMb: 0,
    resolution: '0x0',
    devicePixelRatio: 1,
    preset: 'medium',
    rendererName: '',
  });
  const startedRef = useRef(false);
  const pausedRef = useRef(true);
  const flashlightRef = useRef(false);
  const controllerRef = useRef<PlayerController | null>(null);
  const playerMachineRef = useRef(new PlayerStateMachine());
  const circuitsRef = useRef(new CircuitPanel());
  const inputRef = useRef<InputManager | null>(null);
  const modalOpenRef = useRef(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const performanceMonitorRef = useRef(new PerformanceMonitor({ windowSize: 300 }));
  const softwareRendererRef = useRef(false);
  const relaySyncInFlightRef = useRef(false);
  const relaySyncGenerationRef = useRef(0);
  const relaySyncAbortRef = useRef<AbortController | null>(null);
  const sceneApiRef = useRef<{
    enterWorkstation: () => void;
    exitWorkstation: () => void;
    reset: () => void;
    startBenchmark: () => void;
    setCircuit: (id: CircuitId, state: 'off' | 'on' | 'trip') => void;
    setBreakerOpen: (open: boolean) => void;
    isBreakerOpen: () => boolean;
    setFlashlight: (on: boolean) => void;
    setReducedMotion: (reduced: boolean) => void;
    setFlashingReduction: (reduced: boolean) => void;
    getEnvironmentalSample: () => { interference: number; stormIntensity: number; antennaSignal: number };
    setWindowPresence: (active: boolean) => void;
    setChairShift: (active: boolean) => void;
    setRadioException: (active: boolean) => void;
    setQuality: (quality: 'low' | 'medium' | 'high') => void;
  } | null>(null);

  const submitTransmission = useCallback(async (text: string) => {
    const result = await session.send(text);
    if (!result?.applied) return;
    horrorSignalTrackerRef.current.markTransmission();
    if (sessionRef.current.selectedChannel === '05') {
      directorRef.current.recordConsequence('entity-contact');
      setEncounter(directorRef.current.snapshot);
    }
    const phase = directorRef.current.snapshot.phase;
    if (sessionRef.current.selectedChannel === '02' && (phase === 'promise' || phase === 'promise-pending') && /\bpromise\b|\bi will\b|\bi'll\b|trust me/i.test(text)) {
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
  const pttPhaseRef = useRef(controller.phase);
  pttPhaseRef.current = controller.phase;

  const syncRelayPower = useCallback(async () => {
    if (relaySyncInFlightRef.current) return false;
    relaySyncInFlightRef.current = true;
    const controller = new AbortController();
    relaySyncAbortRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    const generation = relaySyncGenerationRef.current;
    setRelaySync('pending');
    setRelayError(null);
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        if (generation !== relaySyncGenerationRef.current) return false;
        try {
          const restored = await sessionRef.current.restoreRelayPower(controller.signal);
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
      window.clearTimeout(timeout);
      if (relaySyncAbortRef.current === controller) relaySyncAbortRef.current = null;
      if (generation === relaySyncGenerationRef.current) relaySyncInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let cancelled = false;
    let cleanup = () => undefined;
    const initStartedAt = performance.now();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      if (!cancelled) setAssetError('WebGL2 is unavailable. Use the workstation fallback.');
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

    const camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.05, 60);
    camera.rotation.order = 'YXZ';
    cameraRef.current = camera;
    void (async () => {
    let blockout: Awaited<ReturnType<typeof buildV3Scene>>;
    try {
      blockout = await buildV3Scene(renderer, camera);
    } catch (error) {
      if (!cancelled) setAssetError(error instanceof Error ? error.message : String(error));
      renderer.dispose(); renderer.domElement.remove(); rendererRef.current = null;
      return;
    }
    if (cancelled) { blockout.dispose(); renderer.dispose(); renderer.domElement.remove(); return; }
    const scene = blockout.scene;
    scene.add(camera);
    setAssetReady(true);
    blockout.setQuality(softwareRenderer ? 'low' : renderScale);
    const interaction = new InteractionSystem(camera, blockout.interactives, blockout.occluders);

    const controller = new PlayerController({ x: RELAY_LAYOUT.points.radio.x, z: RELAY_LAYOUT.points.radio.z });
    controller.reducedMotion = initialSettings.reducedMotion;
    controllerRef.current = controller;
    blockout.setReducedMotion(initialSettings.reducedMotion);
    blockout.setFlashingReduction(initialSettings.flashingReduction);
    let world: CollisionWorld = createCollisionWorld(RELAY_LAYOUT, false);
    let shutterCollisionOpen = false;
    let airlockUnlocked = false;
    let airlockOpen = false;
    const pause = () => {
      if (!startedRef.current) return;
      pausedRef.current = true;
      playerMachineRef.current.pause();
      input.setEnabled(false);
      input.releasePointerLock();
      controllerResetRef.current();
      sessionRef.current.suspendSpeech();
      void sessionRef.current.getRadioAudio().pause();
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
    let statsCaptured = false;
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
    let horrorAccumulator = 0;
    let demoAccumulator = 0;
    const horrorTimers = new PausableTimers();
    let previousPlayerState = playerMachineRef.current.state;
    const audioRaycaster = new THREE.Raycaster();
    const radioEmitter = new THREE.Vector3(0.62, 1.2, 0.57);
    const audioDirection = new THREE.Vector3();
    const playerMachine = playerMachineRef.current;
    const circuits = circuitsRef.current;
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
      playerMachine.setStandPosition(controller.position.x, controller.position.z);
      playerMachine.requestSit();
      workstationRef.current = true;
      controller.velocity = { x: 0, z: 0 };
      sessionRef.current.getRadioAudio().playEquipment('chair');
      setWorkstation(true);
    };

    const exitWorkstation = () => {
      if (!workstationRef.current) return;
      playerMachine.requestStand();
      workstationRef.current = false;
      controller.velocity = { x: 0, z: 0 };
      sessionRef.current.getRadioAudio().playEquipment('chair');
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
          if (event.state === 'unstable' || event.state === 'brownout') radio.playEquipment('electrical');
        } else if (event.type === 'shutter') {
          airlockUnlocked = event.open;
          if (event.open) {
            radio.playEquipment('breaker');
            void syncRelayPower();
          }
        } else if (event.type === 'horror') {
          radio.playHorrorPulse();
        }
      }
      setEncounter(directorRef.current.snapshot);
    };

    const handleHorrorEvents = (events: HorrorEncounterEvent[]) => {
      for (const event of events) {
        setLastHorrorEvent(event);
      }
      if (events.length) setHorror(horrorDirectorRef.current.snapshot());
    };

    const handleHorrorCues = (cues: HorrorCue[]) => {
      const radio = sessionRef.current.getRadioAudio();
      for (const cue of cues) {
        if (cue.type === 'sound') {
          const options = { occlusion: cue.occlusion ?? 0 };
          if (cue.position && directionalCaptionsRef.current) {
            const direction = describeDirection(controller.position, cue.position, controller.yaw);
            setDirectionalCaption(`${cue.effect.replaceAll('-', ' ').toUpperCase()} // ${direction}`);
            horrorTimers.schedule('directional-caption', 2.5, () => setDirectionalCaption(null));
          }
          const play = () => {
            if (cue.effect === 'knock' && cue.position) radio.playKnock(cue.position, { ...options, key: cue.key });
            else if (cue.effect === 'chair' && cue.position) radio.playChair(cue.position, { ...options, key: cue.key });
            else if (cue.effect === 'breathing-channel') {
              if (cue.position) radio.playSpatialOneShot('breathing-channel', cue.position, { ...options, key: cue.key });
              else radio.playBreathingChannel({ ...options, key: cue.key });
            } else if (cue.effect === 'radio-open') radio.playRadioOpen({ ...options, key: cue.key });
            else if (cue.effect === 'radio-close') radio.playRadioClose({ ...options, key: cue.key });
            else if (cue.effect === 'footsteps-behind') radio.playFootstepsBehind({ ...options, key: cue.key });
            else if (cue.effect === 'metal-contraction' && cue.position) radio.playMetalContraction(cue.position, { ...options, key: cue.key });
            else if (cue.effect === 'radio-static') radio.playStatic(0.18);
          };
          if (cue.delay && cue.delay > 0) horrorTimers.schedule(`sound-${cue.key ?? cue.effect}`, cue.delay, play);
          else play();
        } else if (cue.type === 'line') {
          if (cue.speaker === 'park' && /not what came through/i.test(cue.text)) directorRef.current.recordConsequence('wrong-number-evidence');
          if (cue.speaker === 'park' && /not what came through/i.test(cue.text)) {
            setEncounter(directorRef.current.snapshot);
          }
          const survivorId = cue.speaker === 'ward' || cue.speaker === 'mercer' || cue.speaker === 'park' || cue.speaker === 'sokolov'
            ? cue.speaker
            : null;
          const line: PublicTransmission = {
            id: `horror-${performance.now()}-${cue.text.slice(0, 8)}`,
            channelId: cue.speaker === 'ward' ? '01' : cue.speaker === 'mercer' ? '02' : cue.speaker === 'park' ? '03' : cue.speaker === 'sokolov' ? '04' : cue.speaker === 'entity' ? '05' : sessionRef.current.selectedChannel,
            speaker: survivorId ? 'survivor' : 'system',
            survivorId,
            text: cue.speaker === 'entity' ? `CHANNEL 05 // ${cue.text}` : cue.text,
            timestamp: Date.now(),
          };
          setLocalLine(line);
          setHorrorLines((current) => [...current.slice(-3), line]);
          sessionRef.current.cancelSpeech();
          localReceivingRef.current = true;
          setLocalReceiving(true);
          radio.speak(cue.text, survivorId ?? 'vale', {
            onEnd: () => { localReceivingRef.current = false; setLocalReceiving(false); },
            onError: () => { localReceivingRef.current = false; setLocalReceiving(false); },
          });
        } else if (cue.type === 'visual') {
          if (cue.effect === 'window-presence') blockout.setWindowPresence(true);
          else if (cue.effect === 'chair-shift') blockout.setChairShift(true);
          else if (cue.effect === 'powerless-radio') blockout.setRadioException(true);
          horrorTimers.schedule(`visual-${cue.effect}`, cue.duration, () => {
            if (cue.effect === 'window-presence') blockout.setWindowPresence(false);
            else if (cue.effect === 'chair-shift') blockout.setChairShift(false);
            else if (cue.effect === 'powerless-radio') blockout.setRadioException(false);
          });
        } else if (cue.type === 'choice') {
          setHorrorChoice(cue.prompt);
          input.releasePointerLock();
        } else if (cue.type === 'outcome') {
          setHorrorOutcome(cue.outcome);
          setHorrorChoice(null);
          directorRef.current.recordConsequence(cue.outcome === 'looked' ? 'looked-behind' : 'refused-look');
          setEncounter(directorRef.current.snapshot);
        }
      }
    };
    horrorCueHandlerRef.current = handleHorrorCues;

    sceneApiRef.current = {
      enterWorkstation,
      exitWorkstation,
      reset() {
        workstationRef.current = false;
        playerMachine.reset(RELAY_LAYOUT.points.radio);
        circuits.reset();
        breakerOpenRef.current = false;
        blockout.setBreakerOpen(false);
        setBreakerOpen(false);
        setLogbookOpen(false);
        setDecisionDeferred(false);
        horrorDirectorRef.current.reset();
        horrorSignalTrackerRef.current.reset();
        horrorRuntimeRef.current.reset();
        environmentalSchedulerRef.current.reset();
        demoDirectorRef.current.reset();
        setDemoSnapshot(null);
        horrorTimers.clear();
        setDirectionalCaption(null);
        blockout.setWindowPresence(false);
        blockout.setChairShift(false);
        blockout.setRadioException(false);
        setHorror(horrorDirectorRef.current.snapshot());
        setLastHorrorEvent(null);
        setHorrorChoice(null);
        setHorrorOutcome(null);
        setHorrorLines([]);
        airlockUnlocked = false;
        airlockOpen = false;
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
      setCircuit(id, state) {
        circuits.set(id, state);
        blockout.setCircuit(id, state);
      },
      setBreakerOpen(open) {
        breakerOpenRef.current = open;
        blockout.setBreakerOpen(open);
        setBreakerOpen(open);
      },
      isBreakerOpen() { return blockout.isBreakerOpen(); },
      setFlashlight(on) { blockout.setFlashlight(on); },
      setReducedMotion(reduced) { blockout.setReducedMotion(reduced); },
      setFlashingReduction(reduced) { blockout.setFlashingReduction(reduced); },
      getEnvironmentalSample() { return blockout.getEnvironmentalSample(); },
      setWindowPresence(active) { blockout.setWindowPresence(active); },
      setChairShift(active) { blockout.setChairShift(active); },
      setRadioException(active) { blockout.setRadioException(active); },
      setQuality(quality) { blockout.setQuality(quality); },
      startBenchmark() {
        frames = 0;
        statsCaptured = false;
        firstFrameMs = 0;
        sampleStart = performance.now();
        lastFrame = sampleStart;
        performanceMonitorRef.current.reset();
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
      if (!pausedRef.current) elapsed += dt;
      const physicsStartedAt = performance.now();
      if (startedRef.current && !pausedRef.current) {
        input.poll(dt);
        const look = input.consumeLookDelta();
        if (!modalOpenRef.current) playerMachine.addLook(look.x, look.y, sensitivityRef.current);
        const halfTurnPressed = input.consumePressed('halfTurn');
        if (!modalOpenRef.current && playerMachine.state === 'STANDING' && halfTurnPressed) {
          playerMachine.addLook(Math.PI / sensitivityRef.current, 0, sensitivityRef.current);
        }
        const flashlightPressed = input.consumePressed('flashlight');
        if (flashlightPressed && !modalOpenRef.current) {
          flashlightRef.current = !flashlightRef.current;
          blockout.setFlashlight(flashlightRef.current);
          setFlashlight(flashlightRef.current);
        }
        const workstationPressed = input.consumePressed('workstation');
        if (workstationPressed && !modalOpenRef.current) {
          if (workstationRef.current) {
            input.releasePointerLock();
            window.setTimeout(() => textInputRef.current?.focus(), 0);
          } else if (Math.hypot(controller.position.x - RELAY_LAYOUT.points.radio.x, controller.position.z - RELAY_LAYOUT.points.radio.z) < 2.2) {
            enterWorkstation();
          }
        }
        const interactPressed = input.consumePressed('interact');
        if (interactPressed) {
          const target = interaction.getTarget();
          if (logbookOpen) {
            setLogbookOpen(false);
            setDecisionDeferred(false);
            playerMachine.endInspection();
            if (directorRef.current.snapshot.finalDecision === 'undecided') input.releasePointerLock();
            else void input.requestPointerLock();
          } else if (workstationRef.current && target?.id !== 'logbook') {
            exitWorkstation();
          } else if (target) {
            if (!modalOpenRef.current || target.id === 'logbook') {
              setLastInteraction(target.label);
              horrorSignalTrackerRef.current.markInspected(target.id);
              if (target.id === 'chair' || target.id === 'radio' || target.id === 'microphone' || target.id === 'keyboard') {
                enterWorkstation();
              } else if (target.id === 'logbook') {
                const entries = directorRef.current.inspectOperatorLog();
                if (entries.length) {
                  setOperatorLog(entries);
                  setLogbookOpen(true);
                  playerMachine.beginInspection();
                  input.releasePointerLock();
                  handleEncounterEvents();
                } else {
                  setLocalLine({ id: `log-${performance.now()}`, channelId: sessionRef.current.selectedChannel, speaker: 'system', survivorId: null, text: 'OPERATOR LOG // No final entry recorded.', timestamp: Date.now() });
                }
              } else if (target.id === 'breaker') {
                const phase = directorRef.current.snapshot.phase;
                if (phase === 'blackout' || phase === 'separation') {
                  const open = !breakerOpenRef.current;
                  breakerOpenRef.current = open;
                  blockout.setBreakerOpen(open);
                  setBreakerOpen(open);
                  sessionRef.current.getRadioAudio().playEquipment('breaker');
                } else setLastInteraction('Breaker already engaged');
              } else if (target.id.startsWith('circuit-') && breakerOpenRef.current) {
                const id = target.id.slice(8) as CircuitId;
                const restored = circuits.toggle(id);
                for (const circuit of CIRCUIT_ORDER) blockout.setCircuit(circuit, circuits.get(circuit));
                sessionRef.current.getRadioAudio().playEquipment('breaker');
                if (restored) {
                  directorRef.current.restorePower();
                  handleEncounterEvents();
                } else if (circuits.progress === 0) setLastInteraction('Trip detected. Start again with MAIN.');
              } else if (target.id === 'door') {
                if (airlockUnlocked && !airlockOpen) {
                  airlockOpen = true;
                  displayState.shutterOpen = true;
                  blockout.setShutterOpen(true);
                  sessionRef.current.getRadioAudio().playEquipment('breaker');
                  setLocalLine({ id: `door-${performance.now()}`, channelId: sessionRef.current.selectedChannel, speaker: 'system', survivorId: null, text: 'AIRLOCK // Seal released. The wheel is turning.', timestamp: Date.now() });
                } else {
                  setLocalLine({ id: `door-${performance.now()}`, channelId: sessionRef.current.selectedChannel, speaker: 'system', survivorId: null, text: airlockOpen ? 'AIRLOCK // Open to the exterior.' : 'AIRLOCK // Sealed from the other side.', timestamp: Date.now() });
                }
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
        controller.yaw = playerMachine.pose.yaw;
        controller.pitch = playerMachine.pose.pitch;
        if (playerMachine.state === 'STANDING' && !modalOpenRef.current) {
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
      const physicsMs = performance.now() - physicsStartedAt;

      if (!pausedRef.current) playerMachine.update(Math.min(rawDt, 0.5));
      const pose = playerMachine.pose;
      if (playerMachine.state === 'STANDING' && previousPlayerState !== 'STANDING') {
        controller.position = { x: pose.x, z: pose.z };
        controller.velocity = { x: 0, z: 0 };
      }
      previousPlayerState = playerMachine.state;
      controller.yaw = pose.yaw;
      controller.pitch = pose.pitch;
      if (playerMachine.state === 'STANDING') {
        camera.position.set(controller.position.x, controller.eyeHeight, controller.position.z);
        if (headBobRef.current && !controller.reducedMotion && controller.speed > 0.1) {
          bobTime += dt * controller.speed * 4.2;
          camera.position.y += Math.sin(bobTime) * 0.008;
        }
      } else {
        camera.position.set(pose.x, pose.eyeHeight, pose.z);
        if (['SEATED', 'OPERATING_RADIO', 'INSPECTING'].includes(playerMachine.state)) {
          controller.position = { x: pose.x, z: pose.z };
        }
      }
      camera.rotation.set(controller.pitch, controller.yaw, 0, 'YXZ');
      camera.rotation.z = cameraSwayRef.current && !controller.reducedMotion && !pausedRef.current
        ? Math.sin(elapsed * 0.67) * 0.0015
        : 0;
      blockout.setSeated(playerMachine.state === 'SEATED' || playerMachine.state === 'OPERATING_RADIO' || playerMachine.state === 'INSPECTING');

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

      if (startedRef.current && !pausedRef.current && directorRef.current.snapshot.finalDecision === 'undecided') {
        directorRef.current.update(Math.min(rawDt, 0.5), controller.position, workstationRef.current);
        handleEncounterEvents();
        const receiving = sessionRef.current.receiving || localReceivingRef.current || pttPhaseRef.current === 'recording' || pttPhaseRef.current === 'processing';
        const selectedSurvivor = sessionRef.current.state
          ? Object.values(sessionRef.current.state.survivors).find((survivor) => survivor.channelId === sessionRef.current.selectedChannel)
          : undefined;
        const trust = selectedSurvivor?.cooperationLabel === 'trusting' ? 85
          : selectedSurvivor?.cooperationLabel === 'cooperative' ? 65
            : selectedSurvivor?.cooperationLabel === 'guarded' ? 40 : 20;
        const stress = selectedSurvivor?.stressLabel === 'panicking' ? 95
          : selectedSurvivor?.stressLabel === 'strained' ? 75
            : selectedSurvivor?.stressLabel === 'uneasy' ? 50 : 20;
        const priorTransmission = [...(sessionRef.current.state?.log ?? [])]
          .reverse()
          .find((entry) => entry.speaker === 'operator')?.text ?? '';
        const horrorInput = {
          phase: directorRef.current.snapshot.phase,
          position: controller.position,
          yaw: controller.yaw,
          seated: playerMachine.state !== 'STANDING',
          atWorkstation: workstationRef.current,
          speed: controller.speed,
          flashlight: flashlightRef.current,
          electrical: displayState.power === 'failed' ? 'blackout' as const : displayState.power,
          breakerOpen: breakerOpenRef.current,
          doorVisible: isDirectionVisible(controller.position, { x: 0, z: 5.94 }, controller.yaw),
          windowVisible: isDirectionVisible(controller.position, { x: 0, z: 0 }, controller.yaw),
          chairVisible: isDirectionVisible(controller.position, { x: -0.9, z: 1.57 }, controller.yaw),
          criticalDialogue: receiving,
          radioReceiving: receiving,
          trust,
          stress,
          priorTransmission,
          paused: pausedRef.current,
        };
        horrorSignalTrackerRef.current.update(Math.min(rawDt, 0.5), horrorInput);
        const horrorEvents = horrorDirectorRef.current.update(
          Math.min(rawDt, 0.5),
          horrorSignalTrackerRef.current.snapshot(horrorInput),
        );
        const horrorSignals: HorrorSignals = horrorSignalTrackerRef.current.snapshot(horrorInput);
        if (demo && breakerOpenRef.current) horrorDirectorRef.current.ensureTension(35);
        for (const event of horrorEvents) {
          handleHorrorCues(horrorRuntimeRef.current.start(event, horrorSignals));
        }
        handleHorrorEvents(horrorEvents);
        handleHorrorCues(horrorRuntimeRef.current.update(Math.min(rawDt, 0.5), horrorSignals));
        if (horrorChoice && horrorRuntimeRef.current.snapshot().active !== 'do-not-turn-around') setHorrorChoice(null);
        if (receiving && horrorRuntimeRef.current.snapshot().active === 'breathing-channel') radio.stopOneShot('breathing-channel');
        horrorAccumulator += dt;
        if (horrorAccumulator >= 0.25) {
          horrorAccumulator = 0;
          setHorror(horrorDirectorRef.current.snapshot());
        }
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

      if (demo) {
        const snapshot = demoDirectorRef.current.update(dt, {
          started: startedRef.current,
          paused: pausedRef.current,
          workstation: workstationRef.current,
          phase: directorRef.current.snapshot.phase,
          power: displayState.power,
          breakerOpen: breakerOpenRef.current,
          circuitProgress: circuits.progress,
          fifthRevealed: directorRef.current.snapshot.fifthRevealed,
          finalDecision: directorRef.current.snapshot.finalDecision ?? 'undecided',
          selectedChannel: sessionRef.current.selectedChannel,
          transmissionCount: (sessionRef.current.state?.log ?? []).filter((entry) => entry.speaker === 'operator').length,
          providerMode: sessionRef.current.state?.provider.mode ?? 'mock',
          providerLabel: sessionRef.current.state?.provider.label ?? 'CONNECTING',
        });
        demoAccumulator += dt;
        if (demoAccumulator >= 0.25) {
          demoAccumulator = 0;
          setDemoSnapshot(snapshot);
        }
      }

      displayState.channel = sessionRef.current.selectedChannel;
      displayState.frequency = { '01': 121.5, '02': 121.525, '03': 122.25, '04': 123.975, '05': 130.125 }[sessionRef.current.selectedChannel];
      const environmental = blockout.getEnvironmentalSample();
      displayState.signal = Math.max(0.08, (sessionRef.current.selectedChannel === '05' ? 0.86 : 0.72) - environmental.interference * 0.45);
      displayState.radioActive = sessionRef.current.receiving || localReceivingRef.current;
      interactionAccumulator += dt;
      if (interactionAccumulator >= 0.1) {
        interactionAccumulator = 0;
        focusTarget = interaction.update();
        setFocusLabel(focusTarget?.label ?? null);
      }
      blockout.update(pausedRef.current ? 0 : dt, elapsed, displayState);
      for (const event of environmentalSchedulerRef.current.update(dt, displayState.power, environmental, pausedRef.current)) {
        if (event.effect === 'metal-contraction') radio.playMetalContraction({ x: 2.75, y: 1.8, z: 3.7 }, { gain: 0.07 * event.intensity });
        else if (event.effect === 'ballast-ignition') radio.playBallastIgnition({ x: 0, y: 2.8, z: 3 }, { gain: 0.09 * event.intensity });
        else if (event.effect === 'wind-pressure') radio.playWindPressure({ x: 0, y: 2.1, z: 0 }, { gain: 0.08 * event.intensity });
        else if (event.effect === 'radio-static') radio.playStatic(0.16 + event.intensity * 0.12);
      }
      if (displayState.shutterOpen && !shutterCollisionOpen && blockout.isShutterClear()) {
        world = createCollisionWorld(RELAY_LAYOUT, true);
        shutterCollisionOpen = true;
      }
      const submitStartedAt = performance.now();
      blockout.render();
      const submitMs = performance.now() - submitStartedAt;
      if (frames === 0) firstFrameMs = performance.now() - initStartedAt;

      const now = performance.now();
      horrorTimers.update(dt, pausedRef.current);
      performanceMonitorRef.current.recordFrame(now - lastFrame, { physicsMs, submitMs });
      performanceMonitorRef.current.setRendererStats({
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      });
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
          playerState: playerMachine.state,
          breakerOpen,
          airlockOpen,
          encounter: directorRef.current.snapshot.phase,
          power: displayState.power,
        };
        setDebug(state);
        setLookMethod(input.lookMethod);
      }

      lastFrame = now;
      frames += 1;
      if (!statsCaptured && frames >= 2 && now - sampleStart >= 3000) {
        statsCaptured = true;
        const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
        const measured = performanceMonitorRef.current.snapshot();
        setStats({
          ...measured,
          fps: Math.round(measured.fps * 10) / 10,
          p50Ms: Math.round(measured.p50Ms * 10) / 10,
          p95Ms: Math.round(measured.p95Ms * 10) / 10,
          p99Ms: Math.round(measured.p99Ms * 10) / 10,
          onePercentLowFps: Math.round(measured.onePercentLowFps * 10) / 10,
          p95PhysicsMs: Math.round(measured.p95PhysicsMs * 10) / 10,
          p95SubmitMs: Math.round(measured.p95SubmitMs * 10) / 10,
          firstFrameMs: Math.round(firstFrameMs),
          heapMb: memory ? Math.round(memory.usedJSHeapSize / 1048576) : 0,
          resolution: `${renderer.domElement.width}x${renderer.domElement.height}`,
          devicePixelRatio: renderer.getPixelRatio(),
          preset: renderScaleRef.current,
          rendererName: rendererName || 'UNKNOWN WEBGL RENDERER',
        });
      }
    });

    const onResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      blockout.resize(window.innerWidth, window.innerHeight);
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
          playerState: playerMachine.state,
          breakerOpen,
          airlockOpen,
          encounter: directorRef.current.snapshot.phase,
          power: displayState.power,
        }),
        getEncounter: () => directorRef.current.snapshot,
        getHorror: () => horrorDirectorRef.current.snapshot(),
        getHorrorRuntime: () => horrorRuntimeRef.current.snapshot(),
        getDemo: () => demoDirectorRef.current.snapshot(),
        restoreHorror(snapshot) {
          horrorDirectorRef.current.restore(snapshot);
          setHorror(horrorDirectorRef.current.snapshot());
        },
        setView(view) {
          if (playerMachine.state !== 'STANDING') return;
          controller.position = { x: view.x, z: view.z };
          playerMachine.setStandPosition(view.x, view.z);
          if (view.yaw !== undefined) playerMachine.addLook((playerMachine.pose.yaw - view.yaw) / sensitivity, 0, sensitivity);
          if (view.pitch !== undefined) playerMachine.addLook(0, (playerMachine.pose.pitch - view.pitch) / sensitivity, sensitivity);
        },
        lookAt(x, y, z) {
          const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z;
          const yaw = Math.atan2(-dx, -dz);
          const pitch = Math.atan2(dy, Math.hypot(dx, dz));
          playerMachine.addLook((playerMachine.pose.yaw - yaw) / sensitivity, 0, sensitivity);
          playerMachine.addLook(0, (playerMachine.pose.pitch - pitch) / sensitivity, sensitivity);
        },
        sit() { sceneApiRef.current?.enterWorkstation(); },
        stand() { sceneApiRef.current?.exitWorkstation(); },
        setFlashlight(on) {
          flashlightRef.current = on;
          blockout.setFlashlight(on);
          setFlashlight(on);
        },
        advanceEncounter(seconds) {
          const steps = Math.ceil(seconds * 10);
          for (let index = 0; index < steps; index += 1) directorRef.current.update(0.1, controller.position, workstationRef.current);
          handleEncounterEvents();
        },
        resetEncounter() {
          directorRef.current = new EncounterDirector();
          directorRef.current.start();
          horrorDirectorRef.current.reset();
          horrorSignalTrackerRef.current.reset();
          horrorRuntimeRef.current.reset();
          environmentalSchedulerRef.current.reset();
          demoDirectorRef.current.reset();
          setDemoSnapshot(null);
          horrorTimers.clear();
          setDirectionalCaption(null);
          blockout.setWindowPresence(false);
          blockout.setChairShift(false);
          blockout.setRadioException(false);
          setHorror(horrorDirectorRef.current.snapshot());
          setLastHorrorEvent(null);
          setHorrorChoice(null);
          setHorrorOutcome(null);
          displayState.power = 'normal';
          setLocalLine(null);
          setEncounter(directorRef.current.snapshot);
        },
        startBenchmark() { sceneApiRef.current?.startBenchmark(); },
        exportBenchmark() {
          return performanceMonitorRef.current.exportReport({
            preset: renderScaleRef.current,
            view: directorRef.current.snapshot.phase,
            resolution: `${renderer.domElement.width}x${renderer.domElement.height}`,
            devicePixelRatio: renderer.getPixelRatio(),
          });
        },
      };
    }

    cleanup = () => {
      window.removeEventListener('resize', onResize);
      input.dispose();
      timer.dispose();
      horrorTimers.clear();
      horrorCueHandlerRef.current = () => undefined;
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
    })();
    return () => { cancelled = true; cleanup(); };
  }, []);

  useEffect(() => {
    if (controllerRef.current) {
      controllerRef.current.sensitivity = sensitivity;
      controllerRef.current.reducedMotion = reducedMotion;
    }
    playerMachineRef.current.setReducedMotion(reducedMotion);
    sceneApiRef.current?.setReducedMotion(reducedMotion);
    sceneApiRef.current?.setFlashingReduction(flashingReduction);
    if (cameraRef.current) {
      cameraRef.current.fov = fov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [sensitivity, fov, reducedMotion, flashingReduction]);

  useEffect(() => {
    const radio = session.getRadioAudio();
    for (const [bus, volume] of Object.entries(busVolumes)) radio.setBusVolume(bus as AudioBus, volume);
  }, [busVolumes, session.getRadioAudio]);

  useEffect(() => {
    saveRelaySettings({
      sensitivity,
      fov,
      reducedMotion,
      renderScale,
      headBob,
      cameraSway,
      flashingReduction,
      subtitles,
      directionalCaptions,
      busVolumes,
    });
  }, [sensitivity, fov, reducedMotion, renderScale, headBob, cameraSway, flashingReduction, subtitles, directionalCaptions, busVolumes]);

  useEffect(() => {
    if (controller.phase === 'receiving' || controller.phase === 'processing') playerMachineRef.current.beginTransmission();
    else playerMachineRef.current.endTransmission();
  }, [controller.phase, workstation]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const ratio = renderScale === 'high'
      ? Math.min(window.devicePixelRatio, 1.5)
      : renderScale === 'medium'
        ? softwareRendererRef.current ? 0.35 : Math.min(window.devicePixelRatio, 1)
        : softwareRendererRef.current ? 0.35 : 0.75;
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    sceneApiRef.current?.setQuality(renderScale);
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
    const modalOpen = logbookOpen ||
      Boolean(horrorChoice) ||
      (workstation && (encounter.phase === 'promise' || encounter.phase === 'promise-pending')) ||
      (encounter.fifthRevealed && encounter.finalDecision === 'undecided' && !decisionDeferred) ||
      (encounter.finalDecision !== undefined && encounter.finalDecision !== 'undecided');
    if (modalOpen || paused) {
      inputRef.current?.releasePointerLock();
      if (paused) inputRef.current?.setEnabled(false);
    } else {
      inputRef.current?.setEnabled(true);
    }
    modalOpenRef.current = modalOpen;
  }, [logbookOpen, horrorChoice, decisionDeferred, workstation, encounter.phase, encounter.fifthRevealed, encounter.finalDecision, paused]);

  const begin = async () => {
    if (session.busy || !assetReady || assetError) return;
    setRelayError(null);
    setRelaySync('idle');
    const ready = await session.powerOn({ relayEncounter: true });
    if (!ready) return;
    directorRef.current = new EncounterDirector();
    directorRef.current.start();
    horrorDirectorRef.current.reset();
    horrorSignalTrackerRef.current.reset();
    horrorRuntimeRef.current.reset();
    environmentalSchedulerRef.current.reset();
    demoDirectorRef.current.reset();
    setDemoSnapshot(null);
    setHorror(horrorDirectorRef.current.snapshot());
    setLastHorrorEvent(null);
    setHorrorChoice(null);
    setHorrorOutcome(null);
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
    playerMachineRef.current.resume();
    setPaused(false);
    session.resumeSpeech();
    void sessionRef.current.getRadioAudio().resume();
    const modalOpen = logbookOpen ||
      Boolean(horrorChoice) ||
      (workstation && (encounter.phase === 'promise' || encounter.phase === 'promise-pending')) ||
      (encounter.fifthRevealed && encounter.finalDecision === 'undecided' && !decisionDeferred) ||
      (encounter.finalDecision !== undefined && encounter.finalDecision !== 'undecided');
    inputRef.current?.setEnabled(true);
    if (!modalOpen) await inputRef.current?.requestPointerLock();
  };

  const restart = async () => {
    if (!session.state || session.busy) return;
    const restarted = await session.restart();
    if (!restarted) return;
    relaySyncGenerationRef.current += 1;
    relaySyncAbortRef.current?.abort();
    relaySyncAbortRef.current = null;
    relaySyncInFlightRef.current = false;
    controller.reset();
    controllerRef.current?.reset({ x: RELAY_LAYOUT.points.radio.x, z: RELAY_LAYOUT.points.radio.z }, 0);
    flashlightRef.current = false;
    sceneApiRef.current?.setFlashlight(false);
    setFlashlight(false);
    setLocalLine(null);
    setRelayError(null);
    setRelaySync('idle');
    sceneApiRef.current?.reset();
    directorRef.current = new EncounterDirector();
    directorRef.current.start();
    horrorDirectorRef.current.reset();
    horrorSignalTrackerRef.current.reset();
    setHorror(horrorDirectorRef.current.snapshot());
    setLastHorrorEvent(null);
    setEncounter(directorRef.current.snapshot);
    await resume();
    sceneApiRef.current?.startBenchmark();
  };

  const choosePromise = async (made: boolean) => {
    if (!made) {
      directorRef.current.confirmPromise(false);
      setEncounter(directorRef.current.snapshot);
      inputRef.current?.setEnabled(true);
      void inputRef.current?.requestPointerLock();
      return;
    }
    directorRef.current.requestPromise();
    setEncounter(directorRef.current.snapshot);
    setRelayError(null);
    try {
      session.selectChannel('02');
      await session.send("I'll stay on the radio.", '02');
      directorRef.current.confirmPromise(true);
    } catch {
      directorRef.current.confirmPromise(false);
    } finally {
      setEncounter(directorRef.current.snapshot);
      inputRef.current?.setEnabled(true);
      void inputRef.current?.requestPointerLock();
    }
  };

  const chooseOutcome = (outcome: 'answer-vale' | 'cut-carrier') => {
    if (!directorRef.current.chooseFinalOutcome(outcome)) return;
    setLocalLine(null);
    setEncounter(directorRef.current.snapshot);
    sessionRef.current.getRadioAudio().playHorrorPulse();
  };

  const chooseHorror = (choice: 'look' | 'refuse') => {
    const active = horrorRuntimeRef.current.snapshot().active;
    setHorrorChoice(null);
    if (active === 'do-not-turn-around') {
      horrorCueHandlerRef.current(horrorRuntimeRef.current.choose(choice));
      setHorrorOutcome(horrorRuntimeRef.current.snapshot().outcome);
      horrorRuntimeRef.current.interrupt();
    }
    inputRef.current?.setEnabled(true);
    if (!logbookOpen && encounter.finalDecision === 'undecided') void inputRef.current?.requestPointerLock();
  };

  return (
    <main
      className="relay-shell"
      data-testid="relay-shell"
      data-started={started}
      data-paused={paused}
      data-focus={focusLabel ?? ''}
      data-workstation={workstation}
      data-player-state={debug.playerState}
      data-breaker-open={breakerOpen}
      data-encounter={encounter.phase}
      data-power={encounter.power}
      data-relay-sync={relaySync}
      data-horror-outcome={horrorOutcome ?? ''}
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
          <div className="relay-controls">WASD MOVE // E SIT / STAND // SPACE TRANSMIT // F TORCH // Q HALF-TURN // TAB RADIO</div>
          {directionalCaptions && directionalCaption && <div className="relay-directional-caption" role="status">{directionalCaption}</div>}
          {!workstation && subtitles && horrorLines.length > 0 && (
            <div className="relay-subtitle-overlay" aria-live="polite">
              {horrorLines.slice(-3).map((line) => (
                <div key={line.id} className={`relay-subtitle ${line.speaker}`}>
                  <span>{line.survivorId?.toUpperCase() ?? (line.speaker === 'system' ? 'RELAY' : 'OPERATOR')}</span>
                  <p>{line.text}</p>
                </div>
              ))}
            </div>
          )}
          {demo && demoSnapshot && (
            <div className="relay-demo-guide" role="status" data-demo-step={demoSnapshot.stepIndex}>
              <span>HACKATHON DEMO // STEP {demoSnapshot.stepIndex + 1} / 7 // TARGET {demoSnapshot.target}</span>
              <strong>{demoSnapshot.title}</strong>
              <p>{demoSnapshot.instruction}</p>
              <small>{demoSnapshot.providerLabel} // {demoSnapshot.providerMode.toUpperCase()}</small>
            </div>
          )}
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
          responseFallback={session.responseFallback}
          playbackSource={session.playbackSource}
          localLine={localLine}
          horrorLines={horrorLines}
          subtitles={subtitles}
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
      {workstation && !paused && encounter.fifthRevealed && encounter.finalDecision === 'undecided' && !decisionDeferred && (
        <section className="relay-decision" role="dialog" aria-label="Final decision" aria-modal="true">
          <span>UNREGISTERED CARRIER // 05</span>
          <h2>SOMETHING IS USING VALE&apos;S VOICE</h2>
          <p>The operator log says the station answered before you did.</p>
          <button type="button" onClick={() => setDecisionDeferred(true)}>INSPECT LOG FIRST</button>
          <button type="button" onClick={() => chooseOutcome('answer-vale')}>ANSWER THE VOICE</button>
          <button type="button" onClick={() => chooseOutcome('cut-carrier')}>CUT THE CARRIER</button>
        </section>
      )}
      {workstation && !paused && encounter.finalDecision && encounter.finalDecision !== 'undecided' && (
        <section className="relay-ending" role="dialog" aria-label="Ending" aria-modal="true">
          <span>END OF WATCH</span>
          <h2>{encounter.endingTitle}</h2>
          <p>{encounter.endingText}</p>
          <button type="button" onClick={() => void restart()} disabled={session.busy}>RESTART SHIFT</button>
        </section>
      )}
      {logbookOpen && !paused && (
        <section className="relay-logbook" role="dialog" aria-label="Operator log" aria-modal="true">
          <span>RELAY 04 // OPERATOR LOG</span>
          <h2>NIGHT WATCH ENTRIES</h2>
          {operatorLog.map((entry) => <p key={entry.id}><b>{entry.id}</b> {entry.text}</p>)}
          <button type="button" onClick={() => { setLogbookOpen(false); playerMachineRef.current.endInspection(); if (encounter.finalDecision === 'undecided') inputRef.current?.releasePointerLock(); else void inputRef.current?.requestPointerLock(); }}>CLOSE LOG</button>
        </section>
      )}
      {horrorChoice && !paused && (
        <section className="relay-decision" role="dialog" aria-label="Do not turn around" aria-modal="true">
          <span>MERCER // URGENT</span>
          <h2>DO NOT TURN AROUND</h2>
          <p>{horrorChoice}</p>
          <button type="button" onClick={() => chooseHorror('look')}>LOOK BEHIND YOU</button>
          <button type="button" onClick={() => chooseHorror('refuse')}>KEEP FACING THE RADIO</button>
        </section>
      )}
      {!started && (
        <section className="relay-start" role="dialog" aria-label="Begin Relay 04 shift">
          <span>STUDIO RESERVE PRODUCTION // DEAD AIR</span>
          <h1>RELAY 04</h1>
          <p>17 JULY 1998 // VESPER LINK</p>
          <p className="relay-start-copy">The radio is your only connection. The station around you is not as empty as it looks.</p>
          {demo && <p className="relay-demo-start">GUIDED DEMO // Real game systems. Live and fallback provider modes are labeled honestly.</p>}
          <button type="button" onClick={() => void begin()} disabled={session.busy || !assetReady || Boolean(assetError)}>{assetError ? 'ASSET LOAD FAILED' : !assetReady ? 'LOADING STATION…' : session.busy ? 'ESTABLISHING LINK…' : 'BEGIN SHIFT'}</button>
          {(session.error || relayError) && <p className="relay-error" role="alert">{relayError ?? session.error}</p>}
          {assetError && <p className="relay-error" role="alert">{assetError}</p>}
          {assetError && <a href="/">RETURN TO WORKSTATION</a>}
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
          <label className="relay-check"><input type="checkbox" checked={headBob} onChange={(event) => setHeadBob(event.target.checked)} /> HEAD BOB</label>
          <label className="relay-check"><input type="checkbox" checked={cameraSway} onChange={(event) => setCameraSway(event.target.checked)} /> CAMERA SWAY</label>
          <label className="relay-check"><input type="checkbox" checked={flashingReduction} onChange={(event) => setFlashingReduction(event.target.checked)} /> REDUCE FLASHING</label>
          <label className="relay-check"><input type="checkbox" checked={subtitles} onChange={(event) => setSubtitles(event.target.checked)} /> SUBTITLES</label>
          <label className="relay-check"><input type="checkbox" checked={directionalCaptions} onChange={(event) => setDirectionalCaptions(event.target.checked)} /> DIRECTIONAL SOUND CAPTIONS</label>
          <label>GRAPHICS <select value={renderScale} onChange={(event) => setRenderScale(event.target.value as typeof renderScale)}><option value="low">LOW</option><option value="medium">MEDIUM</option><option value="high">HIGH</option></select></label>
          <fieldset className="relay-audio-settings">
            <legend>AUDIO MIX</legend>
            {(Object.keys(DEFAULT_BUS_VOLUMES) as AudioBus[]).map((bus) => (
              <label key={bus}>
                {bus.toUpperCase()}
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={busVolumes[bus]}
                  onChange={(event) => setBusVolumes((current) => ({ ...current, [bus]: Number(event.target.value) }))}
                />
              </label>
            ))}
          </fieldset>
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
          data-average-frame-ms={stats.averageFrameMs}
          data-p50={stats.p50Ms}
          data-p95={stats.p95Ms}
          data-p99={stats.p99Ms}
          data-one-percent-low-fps={stats.onePercentLowFps}
          data-physics-ms={stats.p95PhysicsMs}
          data-submit-ms={stats.p95SubmitMs}
          data-first-frame-ms={stats.firstFrameMs}
          data-heap-mb={stats.heapMb}
          data-draw-calls={stats.drawCalls}
          data-triangles={stats.triangles}
          data-geometries={stats.geometries}
          data-textures={stats.textures}
          data-resolution={stats.resolution}
          data-device-pixel-ratio={stats.devicePixelRatio}
          data-preset={stats.preset}
          data-renderer={stats.rendererName}
        >
          <span>RELAY 04 // {stats.rendererName}</span>
          <strong>{stats.fps} FPS</strong>
          <small>1% LOW {stats.onePercentLowFps} FPS // P95 {stats.p95Ms} ms</small>
          <small>{stats.drawCalls} calls // {stats.triangles} tris // {stats.resolution} @ {stats.devicePixelRatio}x</small>
          <small>{stats.preset.toUpperCase()} // {stats.geometries} geometries // {stats.textures} textures</small>
        </div>
      )}
      {import.meta.env.DEV && benchmark && (
        <div className="relay-benchmark" data-horror-debug data-tension={horror.tension} data-active-horror={horror.activeEncounter ?? ''}>
          <span>HORROR DIRECTOR // DEVELOPMENT</span>
          <strong>TENSION {Math.round(horror.tension)} / 100</strong>
          <small>ACTIVE {horror.activeEncounter?.toUpperCase() ?? 'NONE'} // RECOVERY {Math.ceil(horror.recoveryRemaining)}s</small>
          <small>LAST {lastHorrorEvent?.id.toUpperCase() ?? 'NONE'} // ENCOUNTERS {Object.values(horror.counts).reduce((total, count) => total + (count ?? 0), 0)}</small>
        </div>
      )}
    </main>
  );
}
