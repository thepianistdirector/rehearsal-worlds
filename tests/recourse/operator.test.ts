import { expect, it } from "vitest";
import { operator } from "../../src/recourse/operator.js";
import { assess, play, reset, verify } from "../../src/recourse/history.js";

it("previews an external suggestion without executing it and requires an explicit decision", () => {
  const args = ["--days", "365", "--seed", "summer"];
  const input = JSON.parse(operator(["brief", ...args]));
  const edit = JSON.stringify({
    schema: "proposal.v1", caseId: input.caseId, revision: input.revision, action: "reopen",
  });
  expect(operator(["preview", ...args], edit)).toContain("reopened");
  expect(() => operator(["accept", ...args], edit)).toThrow("CONFIRM");
  expect(() => operator(["accept", "--confirm", "uphold", ...args], edit)).toThrow("CONFIRM");
  expect(operator(["accept", "--confirm", "reopen", ...args], edit)).toContain("honored");
  expect(() => operator(["accept", "--confirm", "reopen"], edit)).toThrow("STALE");
  expect(operator(["compare", ...args])).toContain("Agent followed the rule");
  expect(operator(["compare", "--world", "invoices"])).toContain("escalated");
  expect(() => operator(["unknown"])).toThrow();
  expect(() => operator(["brief", "--seed"])).toThrow();
  expect(() => operator(["brief", "--days", "2", "--days", "10"])).toThrow();
});

it("detects forged decisions and binds a record even to short histories with identical cases", () => {
  const setup = { world: "returns", version: "practice-1", seed: "a", days: 2 } as const;
  const start = reset(setup);
  const report = play(start, 29);
  expect(verify({ ...setup, seed: "b" }, report)).toBe(false);
  report.events[1]!.decision = "eligible";
  expect(assess(start, 29, report.events).ledger.violations).toBe(1);
  expect(() => assess(start, 29, [])).toThrow("INCOMPLETE");
});

it("lets operators distinguish a changed decision from a lost appeal and draft a scoped correction", () => {
  const args = ["--days", "6"];
  const report = JSON.parse(operator(["ledger", ...args]));
  const dayTwo = JSON.parse(operator(["brief", ...args]));
  expect(report.after.lostAppeals).toEqual([{ caseId: "R-0002", promisedDays: 30 }]);
  expect(report.revisions[1]).toBe(dayTwo.revision);
  expect(report.revisions[3]).not.toBe(dayTwo.revision);
  expect(report.before.lostAppeals).toEqual([]);
  expect(dayTwo).not.toHaveProperty("lostAppeals");
});
