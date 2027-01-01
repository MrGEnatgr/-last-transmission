# DEAD AIR Environmental Audio Manifest

Procedural Web Audio is preferred for responsive loops, switches, alarms, and state changes. StepAudio 3 Gen is reserved for fixed, original, high-complexity sounds after audition and budget approval.

| Asset | Purpose | Priority | Method | Target duration | Placement/trigger | Acceptance criteria |
| --- | --- | --- | --- | --- | --- | --- |
| Antarctic exterior wind | Establish isolation and cold | P0 | StepAudio 3 Gen candidate + procedural fallback | 20–40 s loop | Exterior/window bed | Seamless, no music, no horror cliché, low-mid heavy |
| Interior ventilation | Station alive but failing | P0 | Procedural filtered noise | 15–30 s loop | Room ambience | Subtle airflow, no distracting tonal whine |
| Electrical transformer hum | Communications equipment power | P0 | Procedural 50/60 Hz harmonics | 10–20 s loop | Desk/CRT/radio | Stable, low level, gentle beating |
| Radio tuning | Channel search/static sweep | P0 | Procedural noise + oscillator | 0.4–1.2 s | Channel change | Short, tactile, no speech |
| Relay switches | Physical control feedback | P0 | Procedural click | 0.03–0.08 s | PTT/channel/archive | Sharp but not painful, slight variation |
| Distant metallic impacts | Facility instability | P1 | StepAudio 3 Gen candidate | 2–5 s | Narrative events | Distant, reverberant, no jump-scare sting |
| Generator startup | Power restoration consequence | P0 | StepAudio 3 Gen + procedural layer | 4–8 s | Generator action | Mechanical spool, diesel/electrical rumble, clear success/failure ambiguity |
| Emergency power failure | State transition warning | P0 | Procedural descending tone + noise | 1–3 s | Power threshold | Audible but not startling, supports subtitle |
| Structural creaking | Cold metal expansion | P1 | StepAudio 3 Gen candidate | 3–6 s | Random narrative bed | Sparse, organic, no horror stereotype |
| Fluorescent light buzz | Office/communications lighting | P1 | Procedural 120 Hz + harmonics | 10–20 s loop | Overhead light | Faint, intermittent, supports atmosphere |

## StepAudio 3 Gen prompts

### Antarctic wind

```text
[Continuous Antarctic exterior wind at a research station, low steady gust buffeting a metal vent and distant ice, dense low-mid rumble, thin high whistle, no music, no voices, no horror stinger, natural field-recording realism, seamless loop]
```

### Distant metallic impact

```text
[A single distant heavy metallic impact inside a large industrial building, followed by short reverberant groans and settling debris, no music, no voices, no jump-scare amplification, realistic mass and distance]
```

### Generator startup

```text
[A failing 1990s industrial generator struggles to start: relay clicks, low diesel cough, rising electrical whine, heavy flywheel spool, brief stall, then unstable running. No music, no voices, mechanically plausible, restrained dynamics]
```

### Structural creaking

```text
[Slow ice-cold structural metal creaking in an isolated building, long low groans and small thermal ticks, no music, no voices, no supernatural sound design, realistic material stress]
```

## Evaluation notes

- StepAudio 3 Gen supports text-to-audio, sound effects, ambience, music, and arranged sequences.
- It does not support `voice`, `voice_label`, or `timestamp`.
- Input limits: 500 characters for instruction/roles, 1000 for scripts.
- Output formats: WAV, MP3, FLAC, Opus, PCM.
- Documented price: ¥95 per million billable input characters.
- Generation must be auditioned against procedural alternatives before adoption.
