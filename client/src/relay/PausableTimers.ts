interface PendingTimer {
  remaining: number;
  callback: () => void;
}

export class PausableTimers {
  private readonly timers = new Map<string, PendingTimer>();

  schedule(key: string, delaySeconds: number, callback: () => void): void {
    this.timers.set(key, {
      remaining: Number.isFinite(delaySeconds) ? Math.max(0, delaySeconds) : 0,
      callback,
    });
  }

  update(dt: number, paused: boolean): void {
    if (paused || !Number.isFinite(dt) || dt <= 0) return;
    for (const [key, timer] of [...this.timers]) {
      timer.remaining -= dt;
      if (timer.remaining > 0) continue;
      this.timers.delete(key);
      timer.callback();
    }
  }

  clear(): void {
    this.timers.clear();
  }
}
