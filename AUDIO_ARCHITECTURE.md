# DEAD AIR Audio Architecture

## Goals

- Keep Step 5 responsible for character intelligence and gameplay decisions.
- Move production ASR and TTS behind server-side provider interfaces.
- Preserve browser recognition, browser synthesis, and text input as independent fallbacks.
- Route generated audio through a real Web Audio radio-processing graph.
- Prevent overlapping speech and speaker feedback.
- Make provider availability, latency, and spend visible in development diagnostics.
- Avoid unnecessary paid calls.

## Production pipeline

```text
Microphone
  -> MediaRecorder
  -> POST /api/audio/asr
  -> StepAudio 3 ASR Max SSE adapter
  -> transcript
  -> existing /transmit endpoint
  -> Step 5
  -> deterministic simulation validation
  -> POST /api/audio/tts
  -> StepAudio 3 TTS adapter
  -> audio bytes
  -> Web Audio radio DSP
  -> playback queue
```

## Provider interfaces

The server defines separate interfaces for:

- `AsrProvider.transcribe(audio, options, signal)`
- `TtsProvider.synthesize(request, signal)`
- `TtsProvider.stream(request, signal)`
- `AudioGenProvider.generate(request, signal)`

Each result includes provider identity and measured latency. API keys never leave the server.

## Fallbacks

| Capability | Primary | Fallback 1 | Fallback 2 |
| --- | --- | --- | --- |
| Speech recognition | StepAudio 3 ASR Max | Browser Web Speech recognition | Text input |
| Speech synthesis | StepAudio 3 TTS + Web Audio DSP | Browser speech synthesis + radio texture | Subtitles only |
| Ambience/SFX | Procedural Web Audio | Generated fixed assets | Silence |

Fallbacks are selectable and visible. A failed provider is never described as successful.

## Server endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/audio/diagnostics` | Provider mode, configured models, voices, limits, latency summary, no secrets |
| `POST /api/audio/asr` | Multipart audio upload; returns validated transcript |
| `POST /api/audio/tts` | JSON text/voice request; returns audio binary |
| `POST /api/audio/tts/stream` | SSE audio chunks for experimental streaming clients |
| `POST /api/audio/generate` | Development-only fixed sound generation when explicitly enabled |

Dynamic character responses are not cached. Fixed opening lines may be cached only when the client supplies a stable cache key.

## Voice configuration

Voice assignments live in server configuration and are returned by diagnostics without credentials.

Default recommendations:

| Character | Voice ID |
| --- | --- |
| Ward | `Emily` |
| Mercer | `Ethan` |
| Park | `Elowen` |
| Sokolov | `Edward` |
| Vale | `Julian` |

Environment overrides:

```dotenv
VOICE_WARD=Emily
VOICE_MERCER=Ethan
VOICE_PARK=Elowen
VOICE_SOKOLOV=Edward
VOICE_VALE=Julian
```

## Spending controls

```dotenv
AUDIO_MAX_REQUEST_CNY=0.05
AUDIO_MAX_TOTAL_CNY=1.00
AUDIO_MAX_CACHE_ENTRIES=32
AUDIO_REQUEST_TIMEOUT_MS=20000
```

The server estimates cost from documented billing units before dispatch:

- TTS/Gen: billable input characters × ¥95 / 1,000,000
- ASR Max: audio hours × ¥7.50

Rejected reservations do not call the provider. Failed provider calls release their reservation.

## Latency instrumentation

The server records bounded latency samples for ASR, TTS, and Gen. Diagnostics reports count, p50, p95, and last latency. Client diagnostics also report decode/playback latency where available.

## Radio DSP graph

```text
AudioBufferSource
  -> high-pass filter
  -> low-pass filter
  -> soft saturation
  -> compressor
  -> voice gain
  -> analyser
  -> master

loop noise -> band-pass -> signal-dependent static gain -> master
```

Channel profiles vary filter edges, saturation, static level, and output gain. Ambience ducks during voice playback and recovers afterward.

## Playback queue

- One active voice source at a time.
- New requests are queued, never overlapped.
- Channel change, restart, and teardown cancel the active source and clear the queue.
- Recognition is disabled while generated speech is playing.

## Streaming decision

The adapter supports StepAudio SSE and WebSocket contracts, but the first playback implementation uses complete HTTP audio. Partial MP3/Opus decoding is browser-sensitive and would put text clarity and reliability at risk. Streaming can be enabled later with PCM or a tested MediaSource path.

## Security

- Bearer keys are read only from server environment variables.
- Audio uploads are size-limited and format-validated.
- Diagnostics redact credentials and provider error bodies.
- Development generation routes are disabled by default.
