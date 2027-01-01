export interface Sequenced<T> {
  sequence: number;
  value: T;
}

export function insertSequenced<T>(queue: Sequenced<T>[], item: Sequenced<T>): void {
  queue.push(item);
  queue.sort((left, right) => left.sequence - right.sequence);
}

export function isNextSequenced<T>(queue: Sequenced<T>[], nextSequence: number): boolean {
  return queue[0]?.sequence === nextSequence;
}
