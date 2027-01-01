# DEAD AIR — Memory Architecture

## Purpose

Memory gives each survivor continuity without turning the game into a dialogue tree. It separates what a survivor knows, believes, was told, witnessed, suspected, promised, and emotionally remembers.

Memory is private by default. Channel isolation is a hard boundary, not a prompt suggestion.

## Memory categories

| Kind | Purpose |
|---|---|
| `fact` | Verified simulation or witnessed information. |
| `belief` | A survivor’s interpretation that is not yet verified. |
| `operator_claim` | Something the remote operator said. |
| `witnessed` | Something the survivor directly observed. |
| `learned` | Information acquired from another survivor. |
| `secret` | Private narrative knowledge. |
| `promise` | A commitment that can be kept or broken. |
| `deception` | Suspected or established survivor deception. |
| `emotional` | An emotionally significant event or relationship memory. |

## Metadata

Every structured memory contains:

- `id`
- `kind`
- `source`
- `timestamp`
- `subject`
- `content`
- `confidence` (0–100)
- `importance` (0–100)
- `verified`
- `contradicted`
- `characters`

Sources include simulation, operator, witnessed, survivor, document, broadcast, and narrative.

## Bounds and retrieval

- Maximum **40 structured memories per survivor**.
- Legacy string memory remains bounded to **12 entries** for compatibility.
- Prompt retrieval scores memories by importance, transcript keyword overlap, verification, and contradiction.
- At most **12 memories** are retrieved per request.
- At most **3 memories per category** are inserted into the categorized prompt context.
- `importantMemories` exposes at most 6 flattened memory summaries to the model.

Older low-value memories are evicted first when the bound is reached.

## Creation flows

### Operator communication

Each transmission creates an `operator_claim` private to the selected survivor. Confidence is derived from trust. Promise language such as “I promise,” “I will,” “I’ll,” or “trust me” also creates a high-importance `promise` memory.

### AI response

Each response creates an `emotional` memory. A response with `intent: deceive` also creates a separate unverified `deception` memory.

### Encounters

Co-located survivors can share one important memory from an explicit allowlist: facts, beliefs, witnessed events, and learned information. Operator claims, deception, secrets, promises, and private emotional memories are not shared. The recipient receives a `learned` memory with reduced confidence and attribution to the speaker.

### Contradiction

`contradictMemory` marks the original memory as contradicted, lowers confidence and trust, raises stress, and writes a verified witnessed fact containing the evidence.

### Broken promises

`breakPromise` marks a promise as contradicted, records the evidence as a verified fact, and applies stronger trust, morale, and stress consequences.

Promise state is evaluated during live play. Power, medical, shelter, and evacuation actions can fulfill matching promises; rescue completion breaks unfulfilled promises. Investigations can contradict evidence-sensitive operator claims or deception memories and apply deterministic trust consequences.

## Privacy boundary

The server may send the active survivor’s private facts and memories to Step 5. The browser never receives:

- `privateFacts`
- `memoryEntries`
- `relationships`
- raw trust, stress, fear, fatigue, or morale
- internal replay records

The public DTO exposes only qualitative condition, stress, morale, and cooperation labels plus objective, activity, injuries, and evacuation state.

## Replay

Each accepted transmission records:

- Simulation elapsed time and timestamp
- Channel and survivor
- Operator transcript
- Effective AI response
- Action validation result

Replay is bounded to 100 entries and stripped from public responses. `replaySimulation` can reapply recorded inputs to a matching initial state without calling a model.
