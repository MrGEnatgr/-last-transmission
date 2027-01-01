# Step 5 Integration

## Verified official API facts

Verified against official StepFun documentation on 2026-12-30:

- Base URL: `https://api.stepfun.com/v1`
- Chat endpoint: `POST https://api.stepfun.com/v1/chat/completions`
- Model ID: `step-5`
- Auth: `Authorization: Bearer <STEPFUN_API_KEY>`
- Structured output: `response_format.type = "json_schema"`, `json_schema.strict = true`, with `name` and `schema`
- Non-streaming content: `choices[0].message.content` contains a JSON string
- Completion guard: only accept `finish_reason === "stop"`
- Reasoning effort: Step 5 supports `low`, `medium`, `high`, `xhigh`, and `max`

Sources:

- https://platform.stepfun.com/docs/zh/quickstart/overview
- https://platform.stepfun.com/docs/zh/api-reference/chat/chat-completion-create
- https://platform.stepfun.com/docs/zh/guides/developer/json-mode
- https://platform.stepfun.com/docs/zh/guides/models/step-5

## Request context

Each request receives only the active character's relevant context:

- identity and speaking style
- current room and adjacent rooms
- health, stress, trust, and emotional state
- fear, fatigue, morale, risk tolerance, decision tendencies, activity, injuries, and exposure
- known facts and private facts
- categorized structured memories and directional relationships
- bounded recent transmissions
- bounded important memories
- available actions
- station conditions
- power allocation, generator capacity, rescue countdown, extraction state, act, and recent events
- latest player transcript

The model is instructed to return concise radio dialogue and one proposed action. It is explicitly told not to claim impossible knowledge or movement.

## Response contract

```json
{
  "dialogue": "I can reach the generator, but the north corridor is iced over.",
  "emotion": "anxious",
  "intent": "request_clarification",
  "action": { "type": "wait", "target": null },
  "trustDelta": 0,
  "stressDelta": 2,
  "fearDelta": 1,
  "fatigueDelta": 0,
  "moraleDelta": -1,
  "memory": "Operator asked Mercer to assess the generator route."
}
```

The server validates this shape with Zod, clamps deltas, and asks the simulation to validate the proposed action. The model cannot directly modify arbitrary state.

## Failure policy

- 20-second server timeout per attempt
- At most 2 attempts for retryable 429/5xx responses
- Bounded exponential backoff
- Invalid JSON/schema fails closed; impossible actions receive deterministic refusal feedback
- Missing `STEPFUN_API_KEY` selects `mock` mode
- Mock responses are labeled `MOCK ADAPTER` in the UI and API metadata
- Caller cancellation aborts the upstream request and prevents state mutation
- Duplicate request IDs return the original result without a second model call
- Per-session request limits bound model usage
- TTS and ASR require session attribution and are constrained by per-session audio quotas and concurrency caps

## Usage diagnostics

Each session records AI requests, token counts, estimated cost, latency, failures, audio requests, audio latency, audio estimated cost, and fallback counts. AI cost remains `UNCONFIGURED` unless both token rates are supplied:

```dotenv
STEPFUN_INPUT_CNY_PER_MILLION_TOKENS=
STEPFUN_OUTPUT_CNY_PER_MILLION_TOKENS=
```

The browser sees only aggregate diagnostics, never provider payloads or credentials.

## Environment

```dotenv
STEPFUN_API_KEY=
STEPFUN_BASE_URL=https://api.stepfun.com/v1
STEPFUN_MODEL=step-5
AI_MODE=auto
```

`AI_MODE=auto` uses Step 5 when a key exists and mock mode otherwise. `AI_MODE=mock` forces the development adapter.
