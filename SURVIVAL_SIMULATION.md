# DEAD AIR — Survival Simulation

## Authority and timing

The shared deterministic simulation is authoritative. Step 5 may propose an action, but the server validates it against the current station state before any mutation.

- Time advances in fixed **1-second steps**.
- Fractional polling time is accumulated and never executes partial simulation rules.
- A single `advanceSimulation` call accepts at most **300 seconds**.
- Travel between adjacent rooms takes **6 seconds**.
- Session polling converts real time to simulation time using `simulationSpeed`.
- Real-time interruptions are capped at **5 seconds per server advance** so provider latency, permission prompts, and suspended tabs do not instantly kill the player.
- Normal sessions run at speed 1 with a **720-second rescue window**.

## Facility

The station contains ten connected rooms:

- Communications
- Medical Bay
- Generator Room
- Central Corridor
- Laboratory A
- Laboratory B
- Storage
- Security Office
- Maintenance Tunnel
- Emergency Shelter

Laboratory B begins sealed. Generator restoration unlocks the seal and clears its sealed hazard.

## Power systems

Four systems can draw power:

| System | Primary effect |
|---|---|
| Heating | Raises station and room temperatures toward habitable levels. |
| Medical | Enables treatment and passive medical recovery. |
| Security | Powers security and Laboratory B rooms. |
| Communications | Powers communications rooms. |

Initial state:

- Generator offline.
- Capacity: **2 systems**.
- Security and communications online.
- Heating and medical offline.

Generator capacity can be upgraded from 2 to 4 while a survivor is physically in the Generator Room. Power can be reallocated from emergency power before the generator is online, but the active load cannot exceed capacity.

Restoring the generator:

- Brings the generator online.
- Restores emergency power to at least 92.
- Enables heating.
- Disables security to respect the two-system capacity.
- Unlocks Laboratory B.

## Environmental pressure

Each second:

- Emergency power drains according to generator state and active load.
- Station temperature moves toward −4°C with heating or −42°C without it.
- Room temperature moves toward powered/heated or ambient targets.
- Cold rooms increase exposure and fear.
- Rooms below −35°C reduce health.
- The emergency shelter reduces exposure and fatigue.
- Powered Medical Bay slowly restores health and reduces exposure.
- Fatigue rises slowly over time.
- Health reaching zero marks a survivor lost and disables the radio.

## Validated actions

The AI may propose one of:

- `wait`
- `move`
- `restore_power`
- `upgrade_generator`
- `allocate_power`
- `open_door`
- `investigate`
- `treat`
- `shelter`
- `evacuate`

The simulation checks survivor status, movement, room adjacency, doors, hazards, power capacity, medical power, patient proximity, shelter access, and extraction state. Rejected actions produce deterministic refusal feedback and never partially mutate the station.

## Autonomy

Autonomy is deterministic and event-driven; it does not call the AI.

Starting at 15 seconds and every 30 seconds thereafter:

- Mercer moves toward the generator while it is offline.
- Ward moves toward the Central Corridor while Laboratory B is sealed.
- Park moves toward Medical Bay when medical power is online and someone is critically injured.
- Sokolov moves toward Security when security power is offline.
- Survivors already in the emergency shelter hold position.

Seeded RNG only varies autonomous event wording in the current implementation. Replay and seeded tests still produce identical outcomes.

## Encounters

Starting at 20 seconds and every 45 seconds thereafter, the simulation checks for co-located, stationary, living survivors.

An encounter:

- Shares at most one important fact, belief, witnessed event, or learned memory.
- Records a directional `protected` relationship event.
- Appends a station event.
- Adds an overheard radio log line.

Encounters are bounded by cooldown and never run after the scenario ends.

## Rescue and extraction

- Normal rescue countdown: 720 seconds.
- Extraction opens when the countdown reaches 120 seconds.
- Extraction room: Emergency Shelter.
- A survivor can evacuate only while physically at the extraction room and the route is open.
- Evacuation disables the survivor’s radio and marks them extracted.

## Failure, recovery, and endings

The simulation evaluates:

- **Successful:** all four survivors evacuated.
- **Partial:** at least one evacuated, then rescue expires or no living survivors remain.
- **Dead air:** none evacuated when rescue expires or all survivors are lost.

The end state generates an incident report from actual replay decisions and station events.

Terminal states reject further transmissions and actions. Promise obligations are settled before the final report is generated.

## Replay and determinism

Replay entries store elapsed time, transcript, effective AI response, and action result. `replaySimulation` advances a matching initial state to each recorded time and reapplies the response without any live model call.

Seeded verification runs 100 complete playthroughs across all three endings plus repeatability checks.
