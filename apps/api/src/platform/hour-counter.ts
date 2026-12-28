// Fixed one-hour windows per key, in memory (one instance at the MVP, as minute-counter.ts, EC J4). The openings of a
// direct exchange with INFLUXX are counted per member account, 5 an hour (L4J, 18 T15): a window per key, so that a
// burst of one account never clears the count of another.

export class HourCounter {
  private readonly windows = new Map<string, { hour: number; count: number }>();
  private readonly now: () => Date;

  constructor(now: () => Date) {
    this.now = now;
  }

  /** True when `key` is still under `limit` for the current hour (and counts it). */
  take(key: string, limit: number): boolean {
    const hour = Math.floor(this.now().getTime() / 3_600_000);
    const window = this.windows.get(key);
    if (window === undefined || window.hour !== hour) {
      // a key of an earlier hour is forgotten here; the map never holds more than one window per account
      this.windows.set(key, { hour, count: 1 });
      return limit >= 1;
    }
    if (window.count >= limit) {
      return false;
    }
    window.count += 1;
    return true;
  }

  /** Whole seconds until the current window ends, 1 to 3 600: the Retry-After of a refusal. */
  secondsLeft(): number {
    const milliseconds = 3_600_000 - (this.now().getTime() % 3_600_000);
    return Math.max(1, Math.ceil(milliseconds / 1_000));
  }
}
