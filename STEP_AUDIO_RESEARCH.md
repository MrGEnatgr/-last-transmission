# StepAudio 3 Research

Verified against official StepFun documentation on 2026-12-31.

## Executive summary

StepAudio 3 is available through both standard pay-as-you-go API paths and Step Plan paths. Step Plan uses the same request/response contracts with `/step_plan/v1` replacing `/v1` and charges the subscribed Credit balance.

For DEAD AIR, the recommended production chain is:

```text
Microphone -> StepAudio 3 ASR Max -> Step 5 -> simulation -> StepAudio 3 TTS -> Web Audio DSP
```

Step 5 remains the character intelligence and gameplay decision layer. StepAudio Chat and Realtime are documented alternatives, but they are not required for the current architecture.

## Authentication and base paths

All HTTP and WebSocket APIs use:

```http
Authorization: Bearer $STEPFUN_API_KEY
```

| Route | Standard pay-as-you-go | Step Plan |
| --- | --- | --- |
| Chat Completions | `https://api.stepfun.com/v1/chat/completions` | `https://api.stepfun.com/step_plan/v1/chat/completions` |
| TTS | `POST https://api.stepfun.com/v1/audio/speech` | `POST https://api.stepfun.com/step_plan/v1/audio/speech` |
| TTS WebSocket | `wss://api.stepfun.com/v1/realtime/audio?model=stepaudio-3-tts` | `wss://api.stepfun.com/step_plan/v1/realtime/audio?model=stepaudio-3-tts` |
| ASR Max SSE | `POST https://api.stepfun.com/v1/audio/asr/sse` | `POST https://api.stepfun.com/step_plan/v1/audio/asr/sse` |
| Audio Gen | `POST https://api.stepfun.com/v1/audio/generate` | `POST https://api.stepfun.com/step_plan/v1/audio/generate` |
| Realtime | `wss://api.stepfun.com/v1/realtime?model=stepaudio-3-realtime` | `wss://api.stepfun.com/step_plan/v1/realtime?model=stepaudio-3-realtime` |

Step Plan requires an active subscription and a personal-space Step API key. Account access must be verified at runtime; documentation does not guarantee every model is enabled for every account.

Organization/project keys are documented as incompatible with Step Plan URLs and can return `401 invalid_api_key`; use a personal-space key for `/step_plan/v1`.

## Model contracts

### `stepaudio-3-asr-max`

- Input: Base64 audio inside a JSON request.
- Output: SSE transcript events.
- Endpoint: `POST /v1/audio/asr/sse`.
- Required headers: `Content-Type: application/json`, `Accept: text/event-stream`, bearer auth.
- Supported containers: `ogg`, `mp3`, `wav`, `pcm`, `m4a`.
- PCM requires `codec`, `rate`, `bits`, and `channel`.
- Useful options: `language`, `hotwords`, `enable_itn`, `enable_timestamp`, `disable_vad`.
- Events:
  - `transcript.text.delta` with `delta`
  - `transcript.text.done` with complete `text`
  - `error` with `message`
- The separate `/audio/transcriptions` page lists older models, while the Step Plan integration page lists `stepaudio-3-asr-max`. DEAD AIR should use the explicitly documented SSE contract for ASR Max rather than assume multipart support.
- Standard pay-as-you-go support for `stepaudio-3-asr-max` on `/audio/transcriptions` is inconsistently documented; Step Plan support is explicit. The implementation therefore uses the SSE route for ASR Max.

### `stepaudio-3-tts`

- Input: text plus a voice ID.
- Output: audio binary by default.
- Endpoint: `POST /v1/audio/speech`.
- Maximum input: 1000 characters.
- Formats: `wav`, `mp3`, `flac`, `opus`, `pcm`; default `mp3`.
- Sample rates: 8000, 16000, 22050, 24000, 48000; default 24000.
- Controls:
  - `speed`: 0.5–2.0
  - `volume`: 0.1–2.0
  - `instruction`: up to 500 characters for global tone/persona
  - inline `()` directions are treated as non-spoken instructions
  - `text_normalization`: `standard` or `enhanced`
  - `stream_format`: `audio` or `sse`
  - `return_url`: optional 12-hour URL
- `voice_label` is not supported by StepAudio 3 TTS.
- SSE emits `speech.audio.delta`, `speech.audio.done`, and `speech.audio.error`.
- WebSocket streaming supports sentence/default modes and `mp3_stream`/`opus_stream`/`flac_stream`.

### `stepaudio-3-gen`

- Endpoint: `POST /v1/audio/generate`.
- Task: `text_to_audio`.
- Inputs: `scripts` and/or `instruction`, optional `roles`.
- Output: combined audio containing speech, sound effects, ambience, music, or arranged sequences.
- Formats: `wav`, `mp3`, `flac`, `opus`, `pcm`.
- Streaming: raw `audio` or Base64 SSE chunks.
- Limits: `instruction` and `roles` descriptions up to 500 characters; `scripts` up to 1000 characters.
- Unsupported: `voice`, `voice_label`, `timestamp`, reference-to-audio.
- Suitable for original environmental assets and designed impacts, but procedural Web Audio remains better for responsive loops, switches, and state changes.

### `stepaudio-3-realtime`

- Full-duplex WebSocket voice interaction.
- Input/output audio format: `pcm16`.
- Built-in VAD, interruption, context management, tools, and streaming audio.
- This would bypass the explicit ASR -> Step 5 -> simulation -> TTS pipeline, so it is not the default for DEAD AIR.

### `stepaudio-3-chat`

- Chat Completions model for audio understanding with text replies.
- Returns text; it does not natively return audio despite older generic audio-chat examples.
- Requires the application to maintain message history and perform ASR separately.
- Not used for character intelligence because Step 5 already fills that role.

## English voices

The official list includes English-named voices such as Lisa, Nick, Julian (`velvet-youth`), Jake, Dacey, Eira (`candid-girl`), Jasper (`noble-cast`), Rhys (`vibrant-youth`), Chloe (`lively-girl`), Owen (`soft-spoken-gentleman`), Gideon (`magnetic-voiced-male`), Zoe (`energeticconfident-female`), Clara (`yingwennvsheng`), Elias (`yingwennansheng`), Ethan, Edward, Emily, Kaye, Matthew, Elowen (`soft-girl`), and Alfie.

DEAD AIR casting recommendations are in [VOICE_CASTING.md](VOICE_CASTING.md).

## Pricing

Official prices verified on 2026-12-31:

| Model | Billing |
| --- | --- |
| `stepaudio-3-tts` | ¥95 per million billable input characters |
| `stepaudio-3-gen` | ¥95 per million billable input characters |
| `stepaudio-3-asr-max` | ¥7.50 per audio hour |
| `stepaudio-3-asr` | ¥0.35 per audio hour |
| `stepaudio-3-realtime` | ¥0.65 per session minute |
| `stepaudio-3-chat` | ¥2.70/million uncached input tokens, ¥0.70/million cached input tokens, ¥22/million output tokens |

For TTS/Gen billing, one English letter is one character, one Chinese character is three, one Japanese character is 2.5, and other characters including digits, punctuation, and spaces are one.

## Latency

The official docs describe TTS and ASR as low-latency and Realtime as extremely low-latency, but do not publish a numeric latency SLA for these endpoints. DEAD AIR must measure real request latency and retain browser/text fallbacks.

## Rate limits and availability

- Standard API limits vary by account tier: V0 starts at 5 concurrent, 100 RPM, 2,000,000 TPM.
- Step Plan is governed by monthly Credit allowance rather than the recharge tiers.
- Model access, quota, network route, and account verification can still fail at runtime.
- Preview IDs for Realtime, Chat, Gen, and Music expire on 2026-12-31. Use formal IDs only.

## Implementation decision

- Use ASR Max SSE for recorded push-to-talk clips.
- Use TTS HTTP binary for the first reliable DSP path.
- Implement TTS SSE/WebSocket-compatible adapter boundaries for later streaming, but do not depend on partial MP3 decoding for the initial player.
- Use Gen only for fixed environmental assets after audition and budget approval.
- Keep browser recognition, browser synthesis, and text input as independent fallbacks.

## Sources

- https://platform.stepfun.com/docs/zh/announcements/step-plan-stepaudio-3
- https://platform.stepfun.com/docs/zh/announcements/stepaudio-3-release
- https://platform.stepfun.com/docs/zh/guides/models/stepaudio-3-tts
- https://platform.stepfun.com/docs/zh/guides/models/stepaudio-3-asr
- https://platform.stepfun.com/docs/zh/guides/models/stepaudio-3-gen
- https://platform.stepfun.com/docs/zh/guides/models/stepaudio-3-realtime
- https://platform.stepfun.com/docs/zh/api-reference/audio/create-audio
- https://platform.stepfun.com/docs/zh/api-reference/audio/asr-sse
- https://platform.stepfun.com/docs/zh/api-reference/audio/generate
- https://platform.stepfun.com/docs/zh/api-reference/audio/ws-audio
- https://platform.stepfun.com/docs/zh/step-plan/integrations/audio-api
- https://platform.stepfun.com/docs/zh/guides/pricing/details
- https://platform.stepfun.com/docs/zh/guides/pricing/rate-limits
