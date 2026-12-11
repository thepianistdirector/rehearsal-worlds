import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { goldenRun, goldenPath } from "../support/golden.js";

it("preserves the golden opening and a replayable decision on 0.1.0", () => {
  const expected = JSON.parse(readFileSync(goldenPath, "utf8"));
  expect(goldenRun()).toEqual(expected);
});
