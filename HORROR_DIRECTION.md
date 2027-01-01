# DEAD AIR M2.5 — Horror Direction

## Core principle

**The player becomes afraid to leave the workstation, but increasingly uncomfortable staying there.**

Relay 04 is not combat horror. The player has no weapon and cannot defeat the station. Their tools are communication, observation, trust, environmental awareness, and physical action.

## First encounter beat sheet

1. **Night shift / first contact** — Mercer opens Channel 02. The room is staffed, warm, and operational.
2. **Request** — Mercer asks the operator to remain available. The player may promise or say nothing.
3. **Local relay trip** — Overhead and desk power fail. The radio survives on battery.
4. **Separation** — The player enters the corridor. The workstation is now behind them and acoustically distant.
5. **Call from behind** — Mercer asks why the operator left and says he can still hear them breathing.
6. **Physical restoration** — The player navigates the pump room and resets the breaker. Lights and shutter recover.
7. **Optional bunk telephone** — No dial tone before restoration; a faint fifth carrier afterward.
8. **Return / reveal** — Channel 05 appears only when the player returns to the workstation.

## Branch behavior

- **Return branch:** The player goes back toward the radio before resetting the breaker. Mercer acknowledges the return, but the physical repair is still required.
- **Continue branch:** The player pushes on to the electrical room. Mercer follows with anxious commentary rather than blocking progress.
- Both branches converge on breaker restoration and the Channel 05 reveal.

## Event authority

Environmental horror is controlled by `EncounterDirector`, not by AI output. Events require explicit prerequisites, phase transitions, cooldowns/timers, and player location. AI may respond to dialogue but cannot arbitrarily trigger hauntings, power states, or shutter movement.

## Audio and visual restraint

- No continuous horror score.
- No excessive shake, strobe, bloom, or jump-scare amplification.
- The separation beat uses one low audio pulse, spatial radio distance, and a single authored line.
- Emergency lighting preserves navigation while making the station feel degraded.
- The fifth channel is a relief-and-unease reveal, not a monster jump.

## Promise semantics

A promise is recorded only after the player explicitly chooses the promise action and the transmission succeeds through the existing server path. A provider timeout becomes `unconfirmed`; it is never silently converted into a made promise. Saying nothing records no promise.

## Ambiguity

M2.5 does not explain Vale, the previous operator, the modifications, or the station's supernatural condition. It establishes discomfort and a question, not the full M3 narrative.

## Human verification still required

Automated tests can prove state, input, and rendering. They cannot prove fear. A blind playtest must measure hesitation, route choice, perceived radio position, comfort, and the moment staying at the workstation becomes unpleasant.
