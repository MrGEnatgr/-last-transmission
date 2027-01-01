# DEAD AIR — Survivor Relationships

## Directional model

Relationships are stored per survivor and are intentionally asymmetric. `A → B` records how A feels about B; it does not imply the reverse.

| From \ To | Ward | Mercer | Park | Sokolov | Vale |
|---|---:|---:|---:|---:|---:|
| Ward | 100 | 25 | 45 | 75 | 30 |
| Mercer | 20 | 100 | 85 | 65 | 55 |
| Park | 25 | 80 | 100 | 35 | 70 |
| Sokolov | 70 | 40 | 55 | 100 | 45 |
| Vale | 30 | 55 | 70 | 45 | 100 |

Values are clamped to 0–100. Self-relationship is fixed at 100.

## Relationship events

| Event | Directional delta | Meaning |
|---|---:|---|
| `protected` | +12 | One survivor actively looked out for another. |
| `abandoned` | −18 | One survivor was left behind. |
| `endangered` | −15 | One survivor put another at risk. |
| `lied` | −20 | A survivor’s deception was established. |
| `promise-kept` | +10 | A commitment was honored. |
| `concealed` | −8 | Relevant information was withheld. |

Each event also writes an emotional memory for the survivor who experienced it. AI responses may add bounded relationship deltas, but they cannot directly set arbitrary relationship values.

## Encounters and knowledge spread

An encounter requires:

- Both survivors are alive and not evacuated.
- Neither is moving.
- Both occupy the same room.
- The encounter cooldown has elapsed.

The simulation shares at most one important, non-secret, non-promise memory from one survivor to the other, records a `protected` relationship event, appends a station event, and adds an overheard radio log line.

Secrets and promises do not spread through routine encounters. Operator claims remain private to the selected channel unless a separate legitimate sharing action occurs.

## Trust is not a relationship

- **Trust** is a survivor’s confidence in the remote operator.
- **Relationships** are a survivor’s attitudes toward other survivors and Vale.
- Both are hidden as raw values during normal play.
- Trust is affected by operator communication, contradiction, and broken promises.
- Relationships are affected by encounters, AI-proposed deltas, and deterministic relationship events.

## Public presentation

The browser receives only qualitative cooperation labels:

- `trusting`
- `cooperative`
- `guarded`
- `hostile`

It never receives the relationship matrix or private emotional memories.
