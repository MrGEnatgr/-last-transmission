# DEAD AIR — Endings

## Overview

M2 has three reachable endings. All are determined by simulation state, not by a model declaring that the story is over.

| Ending | Condition | Meaning |
|---|---|---|
| `successful` | All four survivors evacuated | The operator kept the four living signals alive through extraction. |
| `partial` | At least one evacuated, then rescue expires or no living survivors remain | Some personnel escape; the station still takes the rest. |
| `dead-air` | None evacuated when rescue expires or all survivors are lost | Vesper Station goes silent with no confirmed extraction. |

## Successful

Every survivor must:

1. Reach the Emergency Shelter.
2. Remain alive until extraction opens.
3. Receive an accepted `evacuate` action while the route is open.

The fourth evacuation immediately concludes the scenario. The report states that all four survivors were extracted and the station remains sealed.

## Partial

A partial ending occurs when:

- At least one survivor has evacuated, and
- The rescue countdown reaches zero, or no living non-evacuated survivors remain.

The report distinguishes evacuated survivors from those still alive, lost, or unconfirmed at the end.

## Dead air

A dead-air ending occurs when:

- No survivor has evacuated, and
- The rescue countdown reaches zero, or all survivors are lost.

Dead air does not require every survivor to die. A living survivor who is not extracted still produces a dead-air outcome because rescue has failed.

## Incident report

Every ending builds a report from actual simulation records:

- `generatedAt`
- `ending`
- `summary`
- `significantDecisions`
- `survivorOutcomes`
- `timeline`

Significant decisions are accepted, non-wait actions recorded in replay. The timeline is the bounded station event log, including the terminal `ending` event.

## Verification

The seeded suite intentionally reaches all three endings:

- 34 successful runs.
- 33 partial runs.
- 33 dead-air runs.

The Playwright demo captures both a successful evacuation report and a dead-air report in the browser.

## M3 boundary

The endings close the M2 survival scenario. They do not explain Adrian Vale, resolve the Laboratory B incident, or implement the full supernatural arc reserved for M3.
