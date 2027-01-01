# DEAD AIR M2.5 — Spatial Audio

**Implementation:** `client/src/audio/RadioAudio.ts`, `client/src/relay/RelayStation.tsx`

## Bus architecture

| Bus | Contents |
|---|---|
| Radio | Generated dialogue buffers, radio static, positional radio source |
| Ambience | 60/120 Hz hum and filtered wind |
| Equipment | Breaker, telephone, lamp, cassette |
| Footsteps | Short filtered noise bursts; floor/metal zone approximation |
| Horror | Low restrained pulse for the separation beat |
| Breathing | Intermittent filtered noise when stationary |
| UI/SFX | Relay clicks and interface feedback |

All buses connect to a master gain. The radio bus passes through a low-pass filter and HRTF `PannerNode` before the master. Ambience, equipment, footsteps, horror, breathing, and UI remain non-positional in this slice.

## Radio source and listener

- Radio emitter world position: approximately `(3.62, 1.20, 0.57)` at the physical transceiver.
- Listener follows the first-person camera position and orientation every frame.
- Distance uses inverse rolloff with a 1 m reference distance.
- Occlusion is tested at 5 Hz with a ray from camera to radio against scene occluders.
- Occluded radio is attenuated and low-passed to approximate sound through architecture.
- Browser speech fallback cannot be routed through Web Audio. It uses distance/occlusion-aware volume plus captions and is not claimed as true spatial audio.

## Mix behavior

- Ambience ducks while radio speech is active.
- Radio static is signal-dependent during generated-audio playback.
- Breaker, phone, lamp, and cassette have distinct procedural equipment cues.
- Footsteps trigger from controller distance, not wall-clock timers.
- Breathing is sparse and only plays when stationary.
- The horror pulse is a single low transition cue, not a continuous score.

## Provider honesty

- Mock mode is labeled and does not fabricate live StepAudio results.
- Generated StepAudio buffers use the positional path when available.
- Browser speech and subtitles remain available when ASR/TTS providers fail.
- Live StepAudio latency, cancellation, and headphone positioning require funded credentials and human testing.

## Verification

- Automated tests cover provider/fallback behavior and encounter progression.
- Real-input browser runs produce no audio-graph console errors.
- Spatial perception, mix balance, and headphone translation are not claimed from headless tests.
