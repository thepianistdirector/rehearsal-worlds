import { expect, it } from "vitest";
import { measure } from "../../src/recourse/measure.js";

it("uses two batches of twenty explicit resets per world and the two central samples", () => {
  let time = 0;
  let tick = 0;
  const clock = () => {
    if (++tick % 2 === 0) time += 20 - (tick / 2 - 1) % 20;
    return time;
  };
  const result = measure("f".repeat(40), clock);
  expect(result.rows.map(r => r.repeat)).toEqual([1, 2, 1, 2]);
  expect(tick).toBe(160);
  expect(new Set(result.rows.map(r => r.replayPolicyHash)).size).toBe(4);
  for (const row of result.rows) {
    expect(row.samplesMs).toHaveLength(20);
    expect(row.samplesMs.slice(0, 2)).toEqual([20, 19]);
    expect(row.medianMs).toBe(10.5);
  }
  expect(() => measure("unknown")).toThrow("INVALID_COMMIT");
});
