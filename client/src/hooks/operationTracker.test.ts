import { describe, expect, it } from 'vitest';
import { OperationTracker } from './operationTracker.js';

describe('OperationTracker', () => {
  it('invalidates stale operations and aborts their signals', () => {
    const tracker = new OperationTracker();
    const first = tracker.begin();
    expect(tracker.isCurrent(first.generation)).toBe(true);

    const second = tracker.begin();
    expect(first.signal.aborted).toBe(true);
    expect(tracker.isCurrent(first.generation)).toBe(false);
    expect(tracker.isCurrent(second.generation)).toBe(true);

    tracker.cancel();
    expect(second.signal.aborted).toBe(true);
    expect(tracker.isCurrent(second.generation)).toBe(false);
  });
});
