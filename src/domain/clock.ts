export class VirtualClock {
  private currentMs: number;

  constructor(startIso: string) {
    const parsed = Date.parse(startIso);
    if (Number.isNaN(parsed)) {
      throw new Error(`Invalid virtual clock ISO timestamp: ${startIso}`);
    }
    this.currentMs = parsed;
  }

  nowIso(): string {
    return new Date(this.currentMs).toISOString();
  }

  tick(deltaMs: number): string {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new Error(`Virtual clock delta must be a non-negative finite number: ${deltaMs}`);
    }
    this.currentMs += deltaMs;
    return this.nowIso();
  }
}

export function daysElapsed(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(fromIso);
  const toMs = Date.parse(toIso);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    throw new Error(`Invalid ISO timestamp pair: ${fromIso}, ${toIso}`);
  }
  return Math.floor((toMs - fromMs) / (24 * 60 * 60 * 1000));
}
