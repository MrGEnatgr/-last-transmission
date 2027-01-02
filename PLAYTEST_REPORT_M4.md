# DEAD AIR M4 — Playtest Report

**Date:** 2027-01-02
**Method:** Scripted Chromium playthroughs and code/test review; no human participant session.

## What was exercised

- Starting the V3 station and entering seated radio operation.
- Looking behind the seated operator and inspecting the overhead fixture.
- Promise selection, blackout, flashlight use and emergency lighting.
- Opening the breaker cabinet and restoring `MAIN`, `RADIO`, `HEAT`, `LIGHTS`.
- Restored-power ignition and return to the workstation.
- Exterior window and airlock interaction.
- Final Channel 05 decision, operator-log inspection and ending display.
- Pause/resume, restart, repeated seating, 360 look and graphics settings.
- Legacy M2 channels, simultaneous movement, encounter event visibility, power allocation, refusal and both evacuation outcomes.
- Asset-load failure fallback and supplied Tripo fixture binding.

## Observations

- The production station remains readable at 1920×1080 and 1366×768.
- The restored workstation and final decision state are visible in the updated captures.
- The public encounter event is visible without exposing character-private event scope.
- Provider and browser-speech fallbacks are labeled in the radio panel.
- Pause and restart behaved correctly in automated real-input flows.
- The guided demo uses real game state and does not fabricate provider output.

## Accessibility checks exercised

- Persisted reduced-motion setting is applied after asynchronous scene creation.
- Dialog open state prevents `Tab` from being captured by movement input.
- Final decision can be deferred to inspect the operator log.
- Essential horror dialogue remains available in subtitles/history and away from the workstation.
- Directional captions have text equivalents for spatial cues.

## Human playtest still required

A human session should assess:

- Fear, pacing and whether ten encounters feel varied rather than repetitive.
- Whether Channel 05 comprehension survives fallback dialogue.
- Headphone spatialization, speaker translation and dialogue/music balance.
- Motion comfort, flashing tolerance and pointer-lock accessibility.
- Live Step 5/StepAudio naturalness and latency with authorized credentials.
- Full 15–25 minute first-playthrough pacing on target hardware.

No claims are made for these unmeasured subjective or environment-dependent qualities.
