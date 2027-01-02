# DEAD AIR V3 — Demo Walkthrough

**Branch:** `integration/v3-environment`  
**Route:** `/?visual=relay`  
**Purpose:** Demonstrate the verified V3 baseline without claiming live-provider results.

## Before presenting

1. Confirm the checkout is branch `integration/v3-environment`.
2. Launch the game and open `/?visual=relay`.
3. Confirm that mock mode is explicitly labeled. No Tripo, fal, or StepFun credentials were present for this integration, and no new asset generation or live provider calls were made.
4. Do not describe the legacy M2.5 greybox as the V3 baseline.

## Controls to demonstrate

| Input | Action |
| --- | --- |
| `E` | Sit/stand |
| Hold `Space` | Hold transmit |
| Mouse | Look |
| `F` | Flashlight |
| `Escape` | Pause |

## Gameplay sequence

1. Enter the V3 Relay route.
2. Use `E` to sit/stand and show the seated workstation interaction.
3. Hold `Space` to demonstrate transmit, then release it.
4. Use mouse look and `F` to demonstrate look and flashlight controls.
5. Reset the four circuits in the required order: `MAIN`, `RADIO`, `HEAT`, `LIGHTS`.
6. Identify the lighting states supported by V3: normal, unstable, brownout, blackout, emergency, and restored.
7. When the final encounter is reached, record which outcome identifier appears: `answer-vale` or `cut-carrier`.
8. Use `Escape` to demonstrate pause.

This walkthrough does not invent a route to either outcome or a choice-to-outcome mapping. The verified contract is the two outcome identifiers themselves.

## Screenshot index

All captures below are in [docs/screenshots/v3/](screenshots/v3/).

| Capture | 1920×1080 | 1366×768 |
| --- | --- | --- |
| Contact sheet | [contact-1920x1080.jpg](screenshots/v3/contact-1920x1080.jpg) | [contact-1366x768.jpg](screenshots/v3/contact-1366x768.jpg) |
| Starting position | [01-starting-position-1920x1080.png](screenshots/v3/01-starting-position-1920x1080.png) | [01-starting-position-1366x768.png](screenshots/v3/01-starting-position-1366x768.png) |
| Full workstation | [02-full-workstation-1920x1080.png](screenshots/v3/02-full-workstation-1920x1080.png) | [02-full-workstation-1366x768.png](screenshots/v3/02-full-workstation-1366x768.png) |
| Seated workstation | [03-seated-workstation-1920x1080.png](screenshots/v3/03-seated-workstation-1920x1080.png) | [03-seated-workstation-1366x768.png](screenshots/v3/03-seated-workstation-1366x768.png) |
| Open breaker | [07-open-breaker-1920x1080.png](screenshots/v3/07-open-breaker-1920x1080.png) | [07-open-breaker-1366x768.png](screenshots/v3/07-open-breaker-1366x768.png) |
| Flashlight blackout | [08-flashlight-blackout-1920x1080.png](screenshots/v3/08-flashlight-blackout-1920x1080.png) | [08-flashlight-blackout-1366x768.png](screenshots/v3/08-flashlight-blackout-1366x768.png) |
| Emergency lighting | [11-emergency-lighting-1920x1080.png](screenshots/v3/11-emergency-lighting-1920x1080.png) | [11-emergency-lighting-1366x768.png](screenshots/v3/11-emergency-lighting-1366x768.png) |
| Restored power | [12-restored-power-1920x1080.png](screenshots/v3/12-restored-power-1920x1080.png) | [12-restored-power-1366x768.png](screenshots/v3/12-restored-power-1366x768.png) |
| Final encounter | [13-final-encounter-1920x1080.png](screenshots/v3/13-final-encounter-1920x1080.png) | [13-final-encounter-1366x768.png](screenshots/v3/13-final-encounter-1366x768.png) |

## Claims that are safe to make

- V3 is the new playable baseline on `integration/v3-environment`.
- The registry contains 32 external GLBs, 746,641 triangles, 53,116,600 bytes, 70 embedded images, and 20 Tripo provenance IDs.
- 219 unit tests pass; typecheck and build pass; `npm audit` reports 0 vulnerabilities.
- Full Chromium E2E passed 11/11 across V3 and legacy regression flows.
- Mock mode is explicitly labeled.

## Claims to avoid

- Do not claim live Tripo, fal, or StepFun calls succeeded.
- Do not claim RTX 2070 60 FPS; it is untested.
- Do not present the software-WebGL result of 1.7 FPS as hardware performance.

See [LIMITATIONS_V3.md](LIMITATIONS_V3.md) and [PERFORMANCE_REPORT_V3.md](PERFORMANCE_REPORT_V3.md).
