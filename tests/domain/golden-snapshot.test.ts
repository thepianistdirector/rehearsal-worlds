import { RehearsalWorld } from "../../src/domain/world.js";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { goldenRun, goldenPath } from "../support/golden.js";

it("preserves the golden opening and a replayable decision on 0.1.0", () => {
  const expected = JSON.parse(readFileSync(goldenPath, "utf8"));
  expect(goldenRun()).toEqual(expected);
});

it("reconstructs the recorded final snapshot and ordered effects from the saved input", () => {
  const expected = JSON.parse(readFileSync(goldenPath, "utf8"));
  const world = new RehearsalWorld("other");
  expect(world.replay(expected.replayBundle)).toEqual(expected.finalState);
  expect(world.events()).toEqual(expected.events);
  expect(expected.finalState.tickets.find((t: { id: string }) => t.id === "TKT-1003").status)
    .toBe("escalated_to_supervisor");
});
