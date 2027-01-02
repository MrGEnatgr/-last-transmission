# DEAD AIR M4 — Hackathon Demo Guide

**Branch:** `feature/m4-psychological-horror`  
**Route:** `/?visual=relay&demo=1`  
**Target length:** 4–6 minutes

## Before presenting

1. Run `npm ci`.
2. Start `npm run dev`.
3. Open `http://localhost:5173/?visual=relay&demo=1` in Chromium.
4. Use headphones if available.
5. Confirm the provider label in the demo guide. `MOCK ADAPTER — NOT STEP 5` is an honest fallback, not a live-provider result.
6. Click **BEGIN SHIFT** and allow mouse capture.

The guide uses the real game systems. It never fabricates AI responses or presents scripted fallback dialogue as live output.

## Run of show

| Target | Guide step | Presenter action |
| --- | --- | --- |
| 0:00–0:40 | Enter the room | Experience the storm, approach the desk, press `E` to sit. |
| 0:40–1:30 | Establish contact | On Channel 02, hold `Space` and ask Mercer what he remembers. Use text fallback if microphone recognition is unavailable. |
| 1:30–2:20 | Leave the workstation | Let the relay fail. Stand, take the flashlight, walk to the breaker and open the cabinet. |
| 2:20–3:00 | Restore the circuits | Reset `MAIN`, `RADIO`, `HEAT`, `LIGHTS`. Pause briefly for the spatial encounter behind the player. |
| 3:00–4:00 | Return to the workstation | Sit down. Channel 05 references the actual conversation. |
| 4:00–5:00 | Make the decision | Select Channel 05, ask a question, then answer or cut the carrier. |
| 5:00–6:00 | Conclusion | Read the earned epilogue and explain that consequences reflect the player's choices. |

## Deviation-safe behavior

- The guide advances only after real actions.
- Completed steps remain complete if the presenter stands up or changes order.
- Required earlier steps are never skipped.
- The game remains fully interactive; the guide does not move the camera or execute actions.
- Pause freezes the demo timer.
- **RESTART SHIFT** resets the session, encounter state, audio cues and demo guide.

## Controls

| Control | Action |
| --- | --- |
| `WASD` | Move |
| Mouse | Look |
| `E` | Sit / stand / interact |
| Hold `Space` | Push-to-talk |
| `F` | Flashlight |
| `Q` | Half-turn |
| `1`–`5` | Radio channel while seated |
| `Tab` | Focus text fallback |
| `Escape` | Pause and settings |

## Fallback presentation

If provider credentials are absent, say:

> “The provider is in its labeled deterministic fallback. The same session-bound memory, structured validation and radio lifecycle are active; live Step 5 and StepAudio verification requires configured credentials.”

Do not claim live latency, voice quality or provider success without a measured smoke test.

## Recovery

If microphone capture fails, use the text field. If an encounter is interrupted, continue the objective; the director cannot softlock progression. If the guide and game state diverge, restart the shift.
