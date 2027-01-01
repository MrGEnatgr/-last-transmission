# DEAD AIR — Three-Minute Demo Script

## Route

Use the development demo route:

```text
http://localhost:5173/?demo=1&speed=4&rescue=480
```

This keeps the scenario inside a three-minute guided demo while leaving enough time to show all four survivors. The bare `?demo=1` route is faster: speed 8, 240-second rescue window, seed 1998, and approximately 30 seconds of idle simulation.

The provider badge remains visible. With no API key it reads `MOCK ADAPTER — NOT STEP 5`; mock dialogue is never presented as live Step 5 output.

## 0:00–0:20 — Boot and premise

Open the route. Let the boot screen sit for a beat.

Click **POWER ON**.

Say:

> DEAD AIR is a voice-first survival game. You are the remote emergency operator for Vesper Research Station in Antarctica, July 1998. Four survivors are alive. The station is failing, and your only instrument is the radio.

Point out the channel rack, schematic, station temperature, emergency power, and rescue countdown.

## 0:20–0:45 — Four independent survivors

Let Mercer’s opening transmission play.

> Channel 02 is Daniel Mercer. He is practical, injured, and frightened. Ward, Park, and Sokolov acquire carriers as the opening minute progresses. Each has a different objective, motivation, risk tolerance, and private knowledge.

Select channels 01–04. Point out the selected survivor’s objective and qualitative condition.

## 0:45–1:15 — Voice and deterministic consequence

Select channel 02. Hold `SPACE` and say:

> Mercer, go to the generator room. Keep this channel open.

Release `SPACE`. If microphone input is unreliable, type the same phrase into the text fallback.

> Only Mercer’s relevant context reaches the intelligence layer. The response is schema-validated, then the deterministic station simulation decides whether the action is legal.

Show the route and **IN TRANSIT** marker. Send Park toward the Central Corridor at the same time to show multiple survivors moving.

## 1:15–1:45 — Power and refusal

After Mercer reaches the Generator Room, say or type:

> Restore power. Upgrade the generator. Route power to medical.

Point out the four-system allocation panel and the capacity increase.

Then type:

> Go to medical.

Mercer cannot reach Medical Bay directly from the generator. Show the deterministic refusal:

> I cannot reach medical from generator. Give me a route that exists.

## 1:45–2:15 — Memory, relationships, and encounter

Ask Mercer:

> What do you remember?

Point out the bounded memory response. Move Ward toward Security or Central Corridor where another survivor is present and wait for a **STATION EVENTS** encounter line.

> Private channel information does not spread automatically. Survivors share limited knowledge only when they are co-located, and relationships are directional rather than a single party-wide trust score.

## 2:15–2:45 — Evacuation and incident report

When **EXTRACTION OPEN** appears, route the survivors to the Emergency Shelter and issue:

> Evacuate.

Use the schematic and rescue countdown to show the stakes. After the final evacuation, the workstation opens the incident report.

> The report is generated from actual simulation events and accepted decisions. It is not a canned ending screen.

For the failure state, restart with:

```text
http://localhost:5173/?demo=1&speed=20&rescue=30
```

Do nothing. The session reaches a dead-air report in a few seconds.

## 2:45–3:00 — Provider honesty and close

Click **RESTART** or return to the main route.

> Restart creates a clean deterministic session. The badge identifies the active provider. Today the environment has no Step 5 key, so the labeled mock adapter is running. Live model and voice verification still requires server-side credentials.

Close with:

> DEAD AIR turns voice into consequence. Four people, limited power, a failing station, and a rescue window that does not wait.
