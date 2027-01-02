import type { GameState, PublicGameState, PublicSurvivorState, SurvivorId, SurvivorState } from './types.js';

function conditionLabel(survivor: SurvivorState): PublicSurvivorState['condition'] {
  if (survivor.status !== 'alive' || survivor.evacuated) return survivor.evacuated ? 'stable' : 'lost';
  if (survivor.health <= 25 || survivor.exposure >= 80) return 'critical';
  if (survivor.injuries.length > 0 || survivor.exposure >= 40) return 'injured';
  if (survivor.exposure >= 15) return 'exposed';
  return 'stable';
}

function stressLabel(survivor: SurvivorState): PublicSurvivorState['stressLabel'] {
  const value = Math.max(survivor.stress, survivor.fear);
  if (value >= 80) return 'panicking';
  if (value >= 60) return 'strained';
  if (value >= 35) return 'uneasy';
  return 'composed';
}

function moraleLabel(survivor: SurvivorState): PublicSurvivorState['moraleLabel'] {
  if (survivor.morale >= 60) return 'determined';
  if (survivor.morale >= 35) return 'shaken';
  return 'despondent';
}

function cooperationLabel(survivor: SurvivorState): PublicSurvivorState['cooperationLabel'] {
  if (survivor.trust >= 70) return 'trusting';
  if (survivor.trust >= 45) return 'cooperative';
  if (survivor.trust >= 25) return 'guarded';
  return 'hostile';
}

export function toPublicGameState(state: GameState): PublicGameState {
  const { replay: _replay, ...publicState } = state;
  const publicEvents = state.events
    .filter((event) => event.characters.length === 0 || event.type === 'encounter')
    .map((event) => ({ ...event, characters: [] }));
  const publicReport = state.report
    ? { ...state.report, timeline: state.report.timeline.filter((entry) => entry.characters.length === 0) }
    : null;
  const survivors = Object.fromEntries(
    Object.entries(state.survivors).map(([id, survivor]) => {
      const publicSurvivor: PublicSurvivorState = {
        id: survivor.id,
        name: survivor.name,
        channelId: survivor.channelId,
        age: survivor.age,
        location: survivor.location,
        health: survivor.health,
        status: survivor.status,
        radioConnected: survivor.radioConnected,
        objective: survivor.objective,
        activity: survivor.activity,
        injuries: [...survivor.injuries],
        evacuated: survivor.evacuated,
        movement: survivor.movement ? { ...survivor.movement, path: [...survivor.movement.path] } : null,
        condition: conditionLabel(survivor),
        stressLabel: stressLabel(survivor),
        moraleLabel: moraleLabel(survivor),
        cooperationLabel: cooperationLabel(survivor),
      };
      return [id as SurvivorId, publicSurvivor];
    }),
  ) as PublicGameState['survivors'];

  return {
    ...publicState,
    events: publicEvents,
    report: publicReport,
    rooms: Object.fromEntries(Object.entries(state.rooms).map(([id, room]) => [id, { ...room }])) as PublicGameState['rooms'],
    doors: Object.fromEntries(Object.entries(state.doors).map(([id, door]) => [id, { ...door }])),
    flags: { ...state.flags },
    log: state.log.map(({ emotion: _emotion, intent: _intent, ...entry }) => ({ ...entry })),
    survivors,
  };
}
