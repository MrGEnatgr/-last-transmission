# DEAD AIR M4 — Horror Encounters

**Branch:** `feature/m4-psychological-horror`  
**Director:** [HORROR_DIRECTOR.md](HORROR_DIRECTOR.md)  
**Runtime:** `client/src/relay/HorrorEncounterRuntime.ts`

All encounters are selected by the deterministic `HorrorDirector`, executed as interruptible timelines, and resolved without taking away player control. Audio cues are world-space procedural effects; dialogue uses the existing radio voice path with subtitles. Channel 05 uses Vale's synthetic voice profile, never the player's voice.

## 01 — The Third Knock

- **Eligibility:** Act 2+, tension 21+, away from the workstation or in darkness, no active radio dialogue.
- **Timeline:** Two quiet knocks at the airlock. After five seconds, a third knock originates beneath the desk or inside the east wall.
- **Feedback:** Spatial knock cues with different occlusion; no camera movement.
- **Resolution:** Player may investigate. Cooldown 90 seconds; once per session.

## 02 — The Window

- **Eligibility:** Act 3+, tension 41+, workstation or window in view, no active radio dialogue.
- **Timeline:** Park interrupts with an impossible observation. A distant human-like presence fades in outside the window, then Park tries to rationalize it.
- **Feedback:** Spatial 3D presence behind the window, affected by fog, depth and occlusion; radio dialogue.
- **Resolution:** Presence fades after seven seconds. Cooldown 120 seconds; once per session.

## 03 — The Empty Chair

- **Eligibility:** Act 3+, tension 41+, player away from the workstation, chair outside the camera view.
- **Timeline:** Chair creaks and rotates slightly while unseen.
- **Feedback:** Spatial chair cue and subtle physical rotation; collision and seating alignment remain unchanged.
- **Resolution:** Chair remains usable. Cooldown 110 seconds; once per session.

## 04 — The Breathing Channel

- **Eligibility:** Act 3+, tension 45+, workstation, prior operator transcript, no active receive.
- **Timeline:** Faint breathing on an inactive frequency. Breathing pauses while push-to-talk is held and resumes on release. A short synthetic message follows.
- **Feedback:** Radio-open, breathing-channel and radio-close cues through the radio graph.
- **Resolution:** Channel goes quiet. Cooldown 120 seconds; once per session.

## 05 — The Impossible Reply

- **Eligibility:** Act 4+, tension 55+, workstation, actual prior operator transcript.
- **Timeline:** Channel 05 repeats a short harmless phrase from the current session transcript.
- **Feedback:** Distinct synthetic radio voice and subtitle; no microphone recording or voice cloning.
- **Resolution:** Radio closes. Text-input players receive the same experience. Cooldown 150 seconds; once per session.

## 06 — The Breaker

- **Eligibility:** Act 2+, tension 30+, breaker cabinet open, player within 2.2 m, no active radio dialogue.
- **Timeline:** Subtle footsteps approach from behind the player. Nothing obvious is present when the player turns.
- **Feedback:** Spatial movement-bus footsteps with occlusion.
- **Resolution:** No punishment or state change. Cooldown 100 seconds; once per session.

## 07 — The Wrong Number

- **Eligibility:** Act 3+, tension 50+, at least three transmissions, no active receive.
- **Timeline:** Ward claims the operator gave dangerous instructions. Park contradicts the report. A system line warns the player to verify.
- **Feedback:** Radio dialogue and subtitles from two survivors.
- **Resolution:** Attentive players gain evidence; no arbitrary trust punishment. Cooldown 160 seconds; once per session.

## 08 — The Powerless Radio

- **Eligibility:** Act 3+, tension 60+, workstation, blackout or emergency power.
- **Timeline:** Display dies. After three seconds, a short personal transmission arrives through unpowered equipment.
- **Feedback:** Intentional `CARRIER // UNKNOWN` display exception; underlying electrical state is unchanged.
- **Resolution:** Supernatural exception ends without corrupting simulation. Cooldown 180 seconds; once per session.

## 09 — The Other Operator

- **Eligibility:** Act 4+, tension 50+, operator log inspected.
- **Timeline:** A log entry signed with the player's operator ID predates their arrival. Sokolov connects it to Adrian Vale.
- **Feedback:** Log visual cue, system line and survivor dialogue.
- **Resolution:** Mystery deepens without a complete explanation. Cooldown 170 seconds; once per session.

## 10 — Do Not Turn Around

- **Eligibility:** Act 5+, tension 81+, trusted survivor dialogue actively receiving.
- **Timeline:** Mercer interrupts: “Whatever you do… don't turn around.” The player chooses to look or keep facing the radio.
- **Feedback:** Choice dialog releases pointer lock; spatial breathing and dialogue respond to the choice.
- **Resolution:** Looked and refused are distinct nonlethal outcomes. Cooldown 240 seconds; once per session.

## Shared safety rules

- Pause freezes timelines.
- Restart clears active cues, visual timers and outcomes.
- Only one encounter runs at a time.
- Critical dialogue blocks ordinary encounters.
- No encounter writes authoritative simulation state.
- Essential information is available as text.
- Development diagnostics expose tension, active encounter and runtime snapshot only in the debug benchmark surface.
