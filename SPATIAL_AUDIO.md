# DEAD AIR M4 — Spatial Audio

**Branch:** `feature/m4-psychological-horror`

## Design

Headphones are the primary reference, but every cue must remain intelligible on speakers. The mix uses restrained HRTF positioning, inverse-distance attenuation, conservative occlusion filtering and dialogue ducking rather than exaggerated stereo panning.

## Buses

The M4 mixer separates:

- Master
- Environment
- Weather
- Electrical equipment
- Radio
- Survivor dialogue
- Player movement
- Physical interactions
- Horror encounters
- Accessibility cues

Each bus has an independent normalized volume. Master passes through a limiter to control unpredictable peaks.

## Spatial sources

The camera updates the Web Audio listener position and forward vector every frame. Radio audio uses a fixed physical emitter on the workstation. Environmental and encounter one-shots accept world-space positions, distance attenuation and occlusion values. Identical one-shots are gated so repeated triggers cannot stack into an uncontrolled wall of noise.

## Procedural effects

M4 procedural effects include knocks, footsteps behind the player, metal contraction, ballast ignition, radio open/close, chair and cabinet movement, flashlight handling, breathing-channel texture and wind pressure.

These are authored procedural sound-design cues, not production recordings. Major encounter dialogue should use StepAudio when authorized and available; browser speech remains a labeled fallback.

## Environmental responsiveness

`EnvironmentalDynamics` couples fixture tubes, ballast vibration, desk-lamp instability, storm intensity, antenna activity and radio interference to the existing electrical state. `EnvironmentalEventScheduler` emits sparse environmental cues with cooldowns. Reduced-motion mode suppresses sharp visual instability and vibration.

## Accessibility

Essential information is also presented through subtitles, dialogue text and optional directional captions. Hearing is never the only channel for a required objective or choice. Individual master, dialogue and category volumes are exposed through the audio mixer API and settings UI.

## Lifecycle

Audio contexts, sources, filters, panners and buffers are stopped/disconnected on cancellation and disposal. Pause freezes encounter/environment scheduling and suspends or cancels speech according to the existing session lifecycle. Queued dialogue is ordered and stale provider responses are discarded.

## Verification limits

Live StepAudio ASR/TTS, headphone spatialization, speaker translation and perceived mix balance require human/provider verification. Automated tests validate graph structure, bus routing, attenuation, occlusion, overlap gating and disposal; they do not prove the game is frightening or that the mix is subjectively correct.
