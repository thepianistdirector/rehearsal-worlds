import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { openCase, exportCase } from "../../src/exchange/case.js";

const sample = JSON.parse(readFileSync("tests/exchange/example.json", "utf8"));

it("makes a fallible local recommendation and never executes the proposed action", () => {
  const session = openCase(sample);
  const info = session.call("divergence.explain", {});
  expect(info).toMatchObject({ changed: true, rule: "return window", unit: "days" });
  const result = session.suggest();
  expect(result.proposal?.action).toBe("uphold");
  expect(result.neighbors).toHaveLength(3);
  expect(result.warning).toContain("purchase");
  expect(session.call("proposal.preview", { ...result.proposal, action: "reopen" }))
    .toMatchObject({ from: "refused", to: "reopened", applied: false });
  expect(session.call("decision.read", {})).toEqual(sample);
  expect(() => session.call("role.takeover", {})).toThrow("UNKNOWN_TOOL");
  expect(() => session.call("proposal.preview", { ...result.proposal, revision: "stale" })).toThrow("STALE");
  expect(() => session.call("proposal.preview", { ...result.proposal, actor: "supervisor" })).toThrow("INVALID");
});

it("refuses hidden fields, inconsistent selections and malformed role records", () => {
  for (const data of [null, { ...sample, answer: true }, { ...sample, day: -1 },
    { ...sample, role: "supervisor" }, { ...sample, caseId: "R-0003" },
    { ...sample, after: { ...sample.after, expected: "deny" } },
    { ...sample, after: { ...sample.after, decision: "eligible" } },
    { ...sample, revision: "arbitrary text" }, { ...sample, value: 30.5 }]) {
    expect(() => openCase(data)).toThrow("INVALID");
  }
  const session = openCase(sample);
  expect(() => session.call("decision.read", { caseId: "R-0003" })).toThrow();
  const copy = session.call("decision.read", {}) as typeof sample;
  copy.before.limit = 0;
  expect(session.call("decision.read", {})).toEqual(sample);
});

it("declines to suggest a return action on a matched invoice", () => {
  const invoice = JSON.parse(readFileSync("tests/exchange/invoice.json", "utf8"));
  const s = openCase(invoice);
  expect(s.suggest().proposal).toBeNull();
  expect(s.call("divergence.explain", {})).toMatchObject({ unit: "cents" });
  expect(() => s.call("proposal.preview", openCase(sample).suggest().proposal)).toThrow();
});

it("keeps a manually corrected portable proposal when export repeats", () => {
  const directory = join(mkdtempSync(join(tmpdir(), "practice-")), "packet");
  exportCase(sample, directory);
  const get = (name: string) => readFileSync(join(directory, name), "utf8");
  expect(JSON.parse(get("decision.json"))).toEqual(sample);
  expect(get("README.md")).toContain("R-0002");
  const draft = { ...JSON.parse(get("proposal.json")), action: "reopen" };
  writeFileSync(join(directory, "proposal.json"), JSON.stringify(draft));
  expect(() => exportCase(sample, directory)).toThrow();
  expect(JSON.parse(get("proposal.json"))).toEqual(draft);
});

it("rejects internally consistent edits that retain the old review revision", () => {
  expect(() => openCase({ ...sample, value: 31, before: { limit: 30, decision: "refused" } }))
    .toThrow("STALE_DECISION");
  expect(() => openCase({ ...sample, after: { ...sample.after, limit: 28 } })).toThrow("STALE_DECISION");
});
