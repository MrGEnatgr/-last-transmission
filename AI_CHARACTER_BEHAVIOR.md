# DEAD AIR M4 — AI Character Behavior

**Branch:** `feature/m4-psychological-horror`

## Authority

Step 5 proposes dialogue and at most one bounded action. The shared simulation validates and executes every state change. Model output cannot directly write power, inventory, survivor position, death, doors, hazards or ending eligibility.

Provider credentials remain server-side. Structured responses are schema-validated. Malformed output, timeouts, rate limits, cancellation and stale responses fail closed to labeled deterministic fallbacks.

## Survivor model

Each survivor retains an individual identity, location, objective, emotional state, trust, stress, conversation history, relevant memories, confirmed events, personally witnessed events, limited awareness of other survivors, speech pattern and reason to cooperate or refuse.

| Survivor | M4 behavior |
| --- | --- |
| Ward | Disciplined and command-oriented; hides uncertainty and becomes controlling under pressure. |
| Mercer | Practical and technically grounded; uses short explanations and becomes frustrated when ignored. |
| Park | Observant and analytical; notices contradictions and questions impossible events. |
| Sokolov | Reserved and indirect; knows station history and reveals it under pressure. |

## Memory and visibility

- Recent simulation events are filtered by survivor visibility before prompt construction.
| `shareMemory` accepts only `fact`, `belief`, `witnessed` and `learned` memories.
- Private facts, raw emotions, relationships, structured memories and replay remain outside the public DTO.
- Promises, ignored requests, contradictions, helpful actions and questions about Adrian Vale remain available to future dialogue when relevant.
- Memory is bounded; narrative-pinned and verified facts are not displaced by arbitrary raw text.

## Radio behavior

Survivors may interrupt appropriately, ask follow-up questions, refuse dangerous instructions, express uncertainty, disagree, change trust, recognize prior discussion and react to meaningful silence. Dialogue stays concise and radio-appropriate.

The AI never invents successful physical actions. A rejected action produces deterministic visible feedback rather than a false success.

## Verification

Automated tests cover visibility filtering, memory-sharing allowlists, private-state redaction, malformed structured output, provider failure, cancellation, stale responses and entity knowledge boundaries. Naturalness, fear and voice performance still require human playtesting and live-provider checks.
