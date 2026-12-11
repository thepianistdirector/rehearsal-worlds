import { expect, it } from "vitest";
import { RehearsalWorld } from "../../src/domain/world.js";
import type { ReplayBundle } from "../../src/domain/types.js";

const tolerance = Number(process.env.RW_PERF_TOLERANCE ?? 1);
if (!Number.isFinite(tolerance) || tolerance < 1) {
  throw new Error("RW_PERF_TOLERANCE must be finite and at least 1");
}

it("keeps the median of 20 resets below the local budget", () => {
  const world = new RehearsalWorld("reset-budget");
  const samples = Array.from({ length: 20 }, () => {
    const start = performance.now();
    world.reset("reset-budget", "0.1.0");
    return performance.now() - start;
  }).sort((a, b) => a - b);
  expect((samples[9]! + samples[10]!) / 2).toBeLessThan(50 * tolerance);
});

it("replays a thousand steps within the local budget", () => {
  const world = new RehearsalWorld("replay-budget");
  const actor = world.snapshot().actors.find(a => a.role === "support_agent")!;
  const bundle: ReplayBundle = {
    ...world.replayBundle(),
    commands: Array.from({ length: 1000 }, (_, i) => ({
      actor, command: { type: "support.add_note", ticketId: "TKT-1001", body: String(i), internal: true },
    })),
  };
  const start = performance.now();
  const state = world.replay(bundle);
  const elapsed = performance.now() - start;
  expect(state.eventCount).toBe(1000);
  expect(state.tickets[0]!.messages).toHaveLength(1001);
  expect(elapsed).toBeLessThan(1000 * tolerance);
});
