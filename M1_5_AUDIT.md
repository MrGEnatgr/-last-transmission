# DEAD AIR M1.5 Audit

## Starting point

The M1 vertical slice is functional:

- React/Vite workstation and Node API
- Step 5 strict JSON adapter plus labeled mock mode
- Deterministic simulation and public state DTO
- Browser speech recognition and synthesis
- Text fallback, subtitles, transmission log, restart
- Playwright coverage at 1920×1080 and 1366×768

## Gaps addressed in M1.5

| Gap | M1.5 response |
| --- | --- |
| No server-side ASR | StepAudio 3 ASR Max adapter and upload endpoint |
| No server-side TTS | StepAudio 3 TTS adapter and binary/SSE endpoints |
| Browser speech cannot be radio-filtered | Generated audio routed through Web Audio DSP |
| No voice casting system | Configurable assignments and development audition route |
| No provider diagnostics | Availability, model, voice, budget, and latency endpoint |
| No spend controls | Per-request and process-total CNY guards |
| No audio queue | Single-source playback queue with cancellation |
| No generated environmental assets | StepAudio Gen adapter plus asset manifest |
| No immersive visual route | Flagged procedural Three.js greybox |
| No visual comparison | CSS vs 2.5D vs Three.js feasibility document |

## Success criteria

- Existing default workstation remains playable.
- Missing credentials produce explicit mock/browser fallback, never fake StepAudio success.
- Server adapters match official contracts and are unit-tested with fake transport.
- Generated audio can pass through configurable radio DSP.
- Voice audition compares clean and processed output when a provider is available.
- Three.js prototype is isolated behind `?visual=3d`.
- Screenshots and measured frame performance are captured at both target resolutions.
- No M2 simulation or narrative scope is added.

## Non-goals

- Full visual migration
- Replacing Step 5 with StepAudio Chat/Realtime
- Paid asset generation without approval
- Final voice casting without live audition
- Broad mobile support
