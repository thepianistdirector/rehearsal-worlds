import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { project, render } from "../../src/inspection/report.js";

const sample = () => JSON.parse(readFileSync("tests/inspection/ledger.json", "utf8"));

it("distinguishes changed decisions from lost recourse and binds each day", () => {
  const source = sample();
  const report = project(source);
  expect(report.days.filter(d => d.changed)).toHaveLength(2);
  expect(report.days.filter(d => d.lost)).toHaveLength(1);
  expect(report.days[1]).toMatchObject({ id: "R-0002", revision: source.revisions[1], lost: true });
  expect(report.days[3]?.lost).toBe(false);
  expect(render(source)).toEqual(render(sample()));
});

it("rejects a mixed history, incorrect count or invented first difference", () => {
  for (const edit of [
    (s: ReturnType<typeof sample>) => s.after.runId = "mismatch",
    (s: ReturnType<typeof sample>) => s.after.ledger.missed++,
    (s: ReturnType<typeof sample>) => s.before.events[1].value++,
    (s: ReturnType<typeof sample>) => s.after.events[1].decision = "approved",
    (s: ReturnType<typeof sample>) => s.first++,
    (s: ReturnType<typeof sample>) => s.revisions.pop(),
    (s: ReturnType<typeof sample>) => s.after.lostAppeals[0].caseId = "R-0001",
  ]) {
    const s = sample();
    edit(s);
    expect(() => project(s)).toThrow();
  }
});

it("projects only explicit fields and has no remote resources", () => {
  const s = sample();
  s.extra = "</script><script>private-field</script>";
  s.after.events[0].note = "private-field";
  const html = render(s);
  expect(html).not.toContain("private-field");
  expect(html).not.toContain(s.after.runId);
  expect(html).not.toMatch(/https?:\/\//);
  expect(html).toContain("proposal.v1");
});

it("requires an exact one-day correction and matching recovery evidence", () => {
  const source = sample();
  const branch = structuredClone(source.after);
  branch.events[1] = { ...branch.events[1], actor: "supervisor", decision: "reopened", reason: "REVIEW_REQUESTED" };
  branch.reviews = [{ caseId: "R-0002", day: 4, result: "honored" }];
  branch.lostAppeals = [];
  Object.assign(branch.ledger, { missed: 0, refused: 1, resolved: 1, recoveryDays: 2 });
  const edit = {
    change: {
      day: 2, caseId: "R-0002", action: "reopen", value: 30, from: "refused", to: "reopened",
      before: { limit: 30, decision: "eligible" }, after: { limit: 29, decision: "refused" },
      promisedDays: 30, warning: null,
    }, branch, parent: source.after.ledger,
  };
  expect(project(source, edit).correction).toEqual({ day: 2, missed: 0, result: "Review honored on day 4" });
  for (const change of [{ ...edit.change, to: "refused" }, { ...edit.change, promisedDays: 29 },
    { ...edit.change, value: 31 }, { ...edit.change, warning: "CHECK_ORIGINAL_PROMISE" },
    { day: 2, caseId: "R-0002", action: "reopen" }]) {
    expect(() => project(source, { ...edit, change })).toThrow();
  }
  for (const tamper of [
    { ...branch, events: source.after.events }, { ...branch, reviews: [] },
    { ...branch, lostAppeals: source.after.lostAppeals },
    { ...branch, ledger: { ...branch.ledger, recoveryDays: 0 } },
  ]) expect(() => project(source, { ...edit, branch: tamper })).toThrow();
});
