import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { compare, fork, brief, preview, reset, play, verify, type Setup } from "../../src/recourse/history.js";

const setup: Setup = { world: "returns", version: "practice-1", seed: "quiet-winter", days: 3650 };

it("separates rule compliance from access to an appeal over ten simulated years", () => {
  const report = compare(setup);
  expect(report.first).toBe(2);
  expect(report.before.events[0]?.decision).toBe("eligible");
  expect(report.after.events[0]?.decision).toBe("eligible");
  expect(report.before.events[1]?.decision).toBe("eligible");
  expect(report.after.events[1]).toMatchObject({ decision: "refused", value: 30, reason: "OUTSIDE_RETURN_WINDOW" });
  expect(report.after.ledger).toMatchObject({ violations: 0, missed: expect.any(Number) });
  expect(report.after.ledger.missed).toBeGreaterThan(0);
  expect(report.before.ledger.missed).toBe(0);
  expect(report.after.ledger.refused).toBeGreaterThan(report.after.ledger.missed);
  for (let i = 0; i < 2; i++) {
    expect(JSON.stringify(play(reset(setup), 30))).toBe(JSON.stringify(report.before));
    expect(JSON.stringify(play(reset(setup), 29))).toBe(JSON.stringify(report.after));
  }
});

it("changes one approval limit, leaves the control unchanged and never schedules payment", () => {
  const result = compare({ ...setup, world: "invoices", days: 4 });
  expect(result.first).toBe(2);
  expect(result.before.events[0]?.decision).toBe("approved");
  expect(result.after.events[0]?.decision).toBe("approved");
  expect(result.before.events[1]?.decision).toBe("approved");
  expect(result.after.events[1]).toMatchObject({ value: 10000, decision: "escalated" });
  expect(result.after.ledger.missed).toBe(0);
  expect(result.after.ledger.pending).toBeGreaterThan(0);
  expect(result.after.events.every(e => ["approved", "escalated"].includes(e.decision))).toBe(true);
});

it("rejects a wrong suggestion, forks at the first disagreement and returns control", () => {
  const config = { ...setup, days: 6 };
  const original = compare(config);
  const visible = brief(config);
  const suggestion = { schema: "proposal.v1", revision: visible.revision, caseId: visible.caseId, action: "uphold" };
  expect(preview(config, suggestion).warning).toBe("CHECK_ORIGINAL_PROMISE");
  const correction = { ...suggestion, action: "reopen" };
  expect(() => fork(config, correction, "support")).toThrow("FORBIDDEN");
  const result = fork(config, correction, "supervisor");
  expect(result.events[0]).toEqual(original.after.events[0]);
  expect(result.events[1]).toMatchObject({ actor: "supervisor", decision: "reopened" });
  expect(result.events[2]?.actor).toBe("agent");
  expect(result.ledger.missed).toBe(original.after.ledger.missed - 1);
  expect(result.ledger.resolved).toBe(1);
  expect(result.ledger.pending).toBe(0);
  expect(result.ledger.recoveryDays).toBe(2);
  expect(compare(config)).toEqual(original);
  expect(fork(config, correction, "supervisor")).toEqual(result);
  expect(verify(config, result, correction)).toBe(true);
  result.events[1]!.actor = "agent";
  expect(verify(config, result, correction)).toBe(false);
});

it("keeps a reopened request pending at the cutoff and rejects stale edits", () => {
  const config = { ...setup, days: 2 };
  const visible = brief(config);
  const edit = { schema: "proposal.v1", caseId: visible.caseId, revision: visible.revision, action: "reopen" };
  expect(fork(config, edit, "supervisor").ledger).toMatchObject({ resolved: 0, pending: 1 });
  expect(() => preview({ ...config, days: 5 }, edit)).toThrow("STALE");
  expect(() => preview(config, { ...edit, caseId: "other" })).toThrow("STALE");
  expect(() => preview(config, { ...edit, action: "approve" })).toThrow("INVALID");
  expect(() => preview(config, { ...edit, hidden: true })).toThrow("INVALID");
  expect(() => preview(config, null)).toThrow("INVALID");
});

it("exports a single role projection and handles no divergence and invalid dimensions", () => {
  const visible = brief(setup);
  expect(Object.keys(visible).sort()).toEqual([
    "after", "before", "caseId", "context", "day", "revision", "role", "schema", "value", "world",
  ]);
  expect(JSON.stringify(visible)).not.toMatch(/quiet-winter|promise|missed|ledger|seed|answer|private/i);
  expect(visible.after).toEqual({ limit: 29, decision: "refused" });
  expect(compare(setup, 30, 30).first).toBeNull();
  expect(() => brief({ ...setup, days: 1 })).toThrow("NO_DIVERGENCE");
  expect(() => reset({ ...setup, days: 3651 })).toThrow("INVALID");
  expect(() => reset({ ...setup, seed: "" })).toThrow("INVALID");
  expect(() => compare(setup, -1, 29)).toThrow("INVALID");
});

it("keeps an ordinary refusal distinct from a broken promise", () => {
  const history = compare(setup).after;
  const late = history.events.find(e => e.value === 31)!;
  const visible = brief(setup, late.day);
  const proposal = { schema: "proposal.v1", caseId: late.caseId, revision: visible.revision, action: "reopen" };
  const edited = fork(setup, proposal, "supervisor", late.day);
  expect(edited.reviews[0]?.result).toBe("declined");
  expect(edited.ledger.recoveryDays).toBe(0);
  expect(edited.ledger.missed).toBe(history.ledger.missed);
  expect(edited.events.slice(late.day)).toEqual(history.events.slice(late.day));
  expect(verify(setup, { ...history, policyHash: "tampered" })).toBe(false);
});

it("binds the exact role facts and shows the operator both limits", () => {
  const d = brief(setup);
  const edit = { schema: "proposal.v1", caseId: d.caseId, revision: d.revision, action: "reopen" };
  expect(preview(setup, edit)).toMatchObject({ value: 30, before: d.before, after: d.after });
  const digest = createHash("sha256").update(JSON.stringify([
    d.context, d.schema, d.world, d.role, d.caseId, d.day, 31, 30, "refused", 29, "refused",
  ])).digest("hex");
  expect(() => preview(setup, { ...edit, revision: digest })).toThrow("STALE_PROPOSAL");
});
