# DEAD AIR Voice Casting

## Casting principles

- Ordinary people under extraordinary pressure.
- No exaggerated horror performances.
- Adrian Vale initially sounds completely human.
- Distinct rhythm and vocabulary matter more than vocal effects.
- Radio processing should support intelligibility, not impersonation.

## Recommended StepAudio 3 TTS voices

| Character | Primary voice ID | Alternative | Direction |
| --- | --- | --- | --- |
| Dr. Evelyn Ward | `Emily` | `Lisa` | Mature, controlled, authoritative. Measured pace, restrained emotion, crisp consonants. Sound like a station director used to being obeyed. |
| Daniel Mercer | `Ethan` | `Nick` | Early middle age, practical, slightly rough, increasingly exhausted. Natural delivery, occasional dryness, never heroic. |
| Naomi Park | `Elowen` | `Eira` | Young adult, observant, vulnerable. Careful phrasing, controlled anxiety, sound like she is working hard to remain composed. |
| Viktor Sokolov | `Edward` | `Gideon` | Mature, restrained, measured. Low intensity rather than threatening volume. Sound like a security officer evaluating evidence. |
| Dr. Adrian Vale | `Julian` | `Owen` | Calm, articulate, unusually composed, quietly reassuring. Initially indistinguishable from an ordinary colleague. |

These are recommendations based on official voice names and documented categories, not live audition results. The development audition route must be used with a funded account before final casting.

## Delivery instructions

StepAudio 3 TTS uses `instruction` for global direction and `()` for local non-spoken direction. It does not support `voice_label`.

### Evelyn Ward

```text
Controlled, mature woman speaking on a radio. Precise and authoritative, emotionally guarded. Measured pace, minimal inflection, no theatricality.
```

### Daniel Mercer

```text
Practical man in his early forties speaking on a radio. Slightly rough, tired, frightened but functional. Short natural sentences, understated fear, no heroics.
```

### Naomi Park

```text
Young adult woman speaking on a radio. Observant and empathetic, struggling to remain composed. Careful pacing, restrained anxiety, natural hesitation.
```

### Viktor Sokolov

```text
Mature man speaking on a radio. Restrained, measured, quietly intimidating. Suspicious but controlled, never shouting or exaggerated.
```

### Adrian Vale

```text
Calm, articulate man speaking on a radio. Unusually composed and quietly reassuring. Ordinary human warmth, no horror performance, no supernatural vocal effect.
```

## Audition lines

Use the same line for every character to compare identity and delivery:

> Control, this is Vesper. I can hear you. Tell me what you need me to do.

Character-specific second lines:

- Ward: "Containment remains my priority. I need the generator status, not reassurance."
- Mercer: "Yeah. Okay. I can reach it, but the corridor is iced over."
- Park: "I saw the door move. I know how that sounds, but I saw it."
- Sokolov: "I will consider it when you give me evidence I can verify."
- Vale: "You are doing better than the last operator. That is not a criticism."

## Radio profiles

| Character | High cut | Low cut | Saturation | Static | Notes |
| --- | --- | --- | --- | --- | --- |
| Ward | 3600 Hz | 220 Hz | Low | Low | Clean, authoritative |
| Mercer | 3200 Hz | 170 Hz | Medium | Medium | Rough practical channel |
| Park | 3900 Hz | 240 Hz | Low | Low-medium | Preserve vulnerability and clarity |
| Sokolov | 3000 Hz | 150 Hz | Medium-high | Medium | Dense, restrained |
| Vale | 3400 Hz | 190 Hz | Very low | Very low | Disturbingly ordinary |

## Approval process

1. Generate clean samples through the development audition route.
2. Compare clean and radio-processed playback on headphones and speakers.
3. Check intelligibility at low volume.
4. Confirm Adrian does not sound supernatural.
5. Lock voice IDs in server configuration only after approval.
