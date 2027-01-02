# DEAD AIR M4 — Horror Director

**Branch:** `feature/m4-psychological-horror`  
**Implementation:** `client/src/relay/HorrorDirector.ts`  
**Signal tracking:** `client/src/relay/HorrorSignalTracker.ts`

## Purpose

`HorrorDirector` is a centralized, deterministic pacing layer alongside the existing authoritative `EncounterDirector`. It does not write power, survivor, inventory, door, hazard, or ending state. It only selects when a validated encounter may run.

## Tension

Tension is normalized to 0–100:

| Range | Intent |
| --- | --- |
| 0–20 | Normality |
| 21–40 | Subtle disturbance |
| 41–60 | Growing uncertainty |
| 61–80 | Active psychological pressure |
| 81–100 | Major encounter opportunity |

Darkness, time away from the workstation, ignored radio traffic, survivor stress, hesitation and repeated checking raise tension. A powered workstation, trust and flashlight use lower it. Pause freezes all director and tracker time.

## Signals

The live Relay loop supplies narrative act, position, camera yaw, seated state, workstation state, movement speed, flashlight, electrical state, breaker state, door/window/chair visibility, radio activity, critical dialogue, public trust/stress labels, prior operator transcript, inspected objects and accumulated isolation/ignored-transmission time.

Visibility is camera-relative. The empty-chair candidate is rejected while the chair is in view. Door movement is not silently triggered while the player watches the door.

## Selection rules

- Seeded variation makes identical signal sequences deterministic.
- Every encounter has a minimum tension, priority, cooldown, duration, recovery period and per-session limit.
- Narrative, spatial and information prerequisites are checked before selection.
- Only one encounter can be active at a time.
- Major encounters create longer recovery windows.
- Critical survivor dialogue blocks ordinary events; the authored `do-not-turn-around` interruption is the explicit exception.
- Events are never selected solely because a timer expired: context eligibility and tension must also match.
- Interrupted encounters release the active slot but retain cooldown/history and add recovery.
- Snapshots restore tension, timers, active state, counts and cooldowns for restart/save compatibility.
- Development diagnostics are exposed only through `window.__relay` and the development benchmark overlay.

## Encounter categories

- **Ambient:** brief, spatially investigable disturbance.
- **Psychological:** uncertainty, perception and environmental change.
- **Narrative:** contradiction, memory and story revelation.
- **Major:** high-tension story interruption with consequential player choice.

The director cannot make the game unwinnable. Encounter execution must remain interruptible and must not remove player control.

## Verification

Focused tests cover determinism, tension escalation/de-escalation, pause, dialogue masking, cooldowns, repetition limits, spatial visibility, narrative prerequisites, mutual exclusion, interruption, reset and snapshot restore.
