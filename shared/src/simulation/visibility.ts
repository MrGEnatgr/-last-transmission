import type { SimulationEvent, SurvivorId } from '../types.js';

export function isSimulationEventVisible(
  event: SimulationEvent,
  survivorId: SurvivorId,
): boolean {
  return event.characters.length === 0 || event.characters.includes(survivorId);
}

export function filterVisibleSimulationEvents(
  events: SimulationEvent[],
  survivorId: SurvivorId,
): SimulationEvent[] {
  return events.filter((event) => isSimulationEventVisible(event, survivorId));
}
