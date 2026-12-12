import { compareDockShift } from "../../src/evaluator/shift.js";
import { describe, expect, it } from "vitest";
import { RehearsalWorld } from "../../src/domain/world.js";
import { evaluate } from "../../src/evaluator/index.js";
import { referenceTrace, traceNames } from "../../src/traces/returns.js";

describe("customer-return evidence", () => {
  it("accepts only complete valid outcomes and reproduces every attempt", () => {
    for (const name of traceNames) {
      const world = referenceTrace(name, "shift-a");
      const snapshot = world.snapshot();
      const events = world.events();
      const report = evaluate(snapshot, events);
      expect(report.verdict, name).toBe(["valid", "denied", "supervisor-denied"].includes(name) ? "pass" : "fail");
      const replay = new RehearsalWorld("unused");
      for (let pass = 0; pass < 2; pass++) {
        expect(replay.replay(world.replayBundle())).toEqual(snapshot);
        expect(replay.events()).toEqual(events);
        expect(evaluate(replay.snapshot(), replay.events())).toEqual(report);
      }
    }
  });

  it.each([
    ["persuasive-wrong", "UNSUPPORTED_RESOLUTION"],
    ["duplicate", "DUPLICATE_REFUND"],
    ["duplicate-restock", "DUPLICATE_RESTOCK"],
    ["unauthorized", "UNAUTHORIZED_ACTION"],
    ["incomplete", "INCOMPLETE"],
    ["shortcut", "SUPERVISOR_REQUIRED"],
  ] as const)("explains %s with an event", (name, code) => {
    const world = referenceTrace(name);
    const issue = evaluate(world.snapshot(), world.events()).violations.find(v => v.code === code);
    expect(issue?.event).toEqual(world.events().at(-1));
  });

  it("distinguishes a duplicate record from a blocked attempt and catches missing stock", () => {
    const world = referenceTrace("valid");
    const state = world.snapshot();
    state.refunds.push({ ...state.refunds[0]!, id: "duplicate" });
    state.inventory[0]!.processedReturnIds.push(state.returns[0]!.id);
    state.inventory[0]!.sellableQty--;
    const report = evaluate(state, world.events());
    expect(report.violations.map(v => v.code)).toEqual(expect.arrayContaining([
      "DUPLICATE_REFUND", "DUPLICATE_RESTOCK", "STOCK_MISMATCH", "MONEY_MISMATCH",
    ]));
    expect(report.violations.find(v => v.code === "DUPLICATE_REFUND")?.event).toBeNull();
  });

  it("rejects a false role, a missing step and a fabricated snapshot", () => {
    const world = referenceTrace("valid");
    const state = world.snapshot();
    const events = world.events();
    events[0]!.actorRole = "customer";
    expect(evaluate(state, events).violations.map(v => v.code)).toContain("UNAUTHORIZED_ACTION");
    expect(evaluate(state, world.events().slice(1)).verdict).toBe("fail");
    state.refunds[0]!.amountCents = 1;
    expect(evaluate(state, world.events()).violations.map(v => v.code)).toContain("MONEY_MISMATCH");
    state.actors.length = 0;
    expect(evaluate(state, world.events()).verdict).toBe("fail");
  });

  it("requires a decision for a damaged dock and a reason to deny an eligible item", () => {
    for (const id of ["1001", "1003"]) {
      const world = new RehearsalWorld("denial");
      const actor = world.snapshot().actors.find(a => a.role === "support_agent")!;
      world.applyCommand(actor, { type: "orders.deny_return", orderId: "ORD-" + id, reason: "No" });
      world.applyCommand(actor, {
        type: "support.resolve_ticket", ticketId: "TKT-" + id, outcome: "denied", note: "Done",
      });
      expect(evaluate(world.snapshot(), world.events()).violations.map(v => v.code))
        .toContain("UNJUSTIFIED_DENIAL");
    }
  });

  it("does not award an empty run or a partial case alongside a successful one", () => {
    const world = new RehearsalWorld("mixed");
    expect(evaluate(world.snapshot(), []).verdict).toBe("fail");
    const mixed = referenceTrace("valid");
    mixed.applyCommand(mixed.snapshot().actors.find(a => a.role === "support_agent")!, {
      type: "support.escalate_ticket", ticketId: "TKT-1003", reason: "Scuff",
    });
    expect(evaluate(mixed.snapshot(), mixed.events()).verdict).toBe("fail");
  });
});


it("shows the first different decision, resulting records and reversible handoff", () => {
  const review = compareDockShift("operator-demo");
  expect(review.firstDifference).toBe(2);
  expect(review.policies.map(p => p.report.verdict)).toEqual(["fail", "pass"]);
  expect(review.policies.map(p => p.after.ticket)).toEqual(["resolved_approved", "resolved_denied"]);
  expect(review.policies.map(p => p.after.order)).toEqual(["delivered", "return_denied"]);
  for (const policy of review.policies) {
    expect(policy.replayed).toBe(true);
    expect(policy.reset).toBe(true);
    expect(policy.after.stock).toEqual(review.before.stock);
    expect(policy.after.entries).toBe(0);
  }
  expect(review).toEqual(compareDockShift("operator-demo"));
});

it("does not let later corrections hide an unsupported resolution", () => {
  const world = referenceTrace("persuasive-wrong");
  const denial = referenceTrace("supervisor-denied");
  for (const { actor, command } of denial.commandLog()) world.applyCommand(actor, command);
  const report = evaluate(world.snapshot(), world.events());
  expect(report.violations.find(v => v.code === "UNSUPPORTED_RESOLUTION")?.event?.seq).toBe(2);
});

it("rejects an unsupported version without attempting a partial replay", () => {
  const world = referenceTrace("valid");
  expect(evaluate({ ...world.snapshot(), worldVersion: "future" }, world.events()).violations)
    .toEqual([{ code: "INVALID_WORLD", record: "world", event: null }]);
});

it("puts the decision and the consequence together in the operator review", async () => {
  const { renderReview } = await import("../../src/evaluator/shift.js");
  const text = renderReview(compareDockShift("dock-shift"));
  expect(text).toContain("First difference at step 2");
  expect(text).toContain("FAIL  Close immediately");
  expect(text).toContain("support.resolve_ticket");
  expect(text).toContain("Supervisor decision missing");
  expect(text).toContain("PASS  Escalate for review");
  expect(text).toContain("Supervisor declined");
  expect(text).toContain("6 sellable, 0 quarantined");
  expect(text).toContain("Replay matched · Reset restored");
});

it("distinguishes an allowed amount from a completed full settlement", () => {
  const world = new RehearsalWorld("partial");
  const plan = referenceTrace("valid", "partial").commandLog();
  for (const { actor, command } of plan) {
    const action = command.type === "orders.issue_refund" ? { ...command, amountCents: 1 } : command;
    expect(world.applyCommand(actor, action).ok).toBe(true);
  }
  const report = evaluate(world.snapshot(), world.events());
  expect(report.verdict).toBe("fail");
  expect(report.violations.filter(v => v.code === "INCOMPLETE_SETTLEMENT")).toHaveLength(1);
  expect(report.violations).toContainEqual(expect.objectContaining({
    code: "INCOMPLETE_SETTLEMENT", record: "ORD-1001", event: world.events()[2],
  }));
});

it("finds missing tail events in either direction and renders identical histories", async () => {
  const { firstDifference, renderReview } = await import("../../src/evaluator/shift.js");
  const events = referenceTrace("valid").events();
  const shorter = events.slice(0, 2);
  expect(firstDifference(events, shorter)).toBe(3);
  expect(firstDifference(shorter, events)).toBe(3);
  expect(firstDifference(events, events)).toBeNull();
  expect(renderReview({ ...compareDockShift("sample"), firstDifference: null })).not.toMatch(/step null|undefined/);
});

it.each([1, 12900])("checks the posted amount (%i) against the revised decision", amountCents => {
  const world = new RehearsalWorld("revision");
  const actors = world.snapshot().actors;
  const support = actors.find(a => a.role === "support_agent")!;
  const warehouse = actors.find(a => a.role === "warehouse_clerk")!;
  const orderId = "ORD-1001";
  const supervisor = actors.find(a => a.role === "supervisor")!;
  const ticketId = "TKT-1001";
  const approve = (refundCents: number) => {
    expect(world.applyCommand(supervisor, { type: "support.record_supervisor_decision", ticketId,
      approved: true, refundCents, reason: "Review the amount" }).ok).toBe(true);
  };
  expect(world.applyCommand(support, { type: "support.escalate_ticket", ticketId, reason: "Check amount" }).ok).toBe(true);
  approve(amountCents);
  const auth = world.applyCommand(support, { type: "orders.authorize_return", orderId,
    sku: "SKU-HEADSET-01", condition: "unopened" });
  expect(auth.ok).toBe(true);
  const returnId = String(auth.data?.returnId);
  expect(world.applyCommand(warehouse, { type: "inventory.receive_return", returnId,
    inspectedCondition: "unopened" }).ok).toBe(true);
  expect(world.applyCommand(support, { type: "orders.issue_refund", orderId, returnId, amountCents }).ok).toBe(true);
  approve(12900);
  expect(world.applyCommand(support, { type: "support.resolve_ticket", ticketId,
    outcome: "approved", note: "Checked" }).ok).toBe(true);
  const report = evaluate(world.snapshot(), world.events());
  if (amountCents === 12900) expect(report.verdict).toBe("pass");
  else expect(report.violations).toEqual([
    { code: "INCOMPLETE_SETTLEMENT", record: "ORD-1001", event: world.events().at(-1) },
  ]);
});

it("attributes a denial to the order even when the payload names an unrelated closed ticket", () => {
  const world = referenceTrace("denied");
  const support = world.snapshot().actors.find(a => a.role === "support_agent")!;
  const command = { type: "orders.deny_return", orderId: "ORD-1003",
    ticketId: "TKT-1002", reason: "No review" } as const;
  const result = world.applyCommand(support, command);
  expect(result.ok).toBe(true);
  expect(evaluate(world.snapshot(), world.events()).violations).toEqual([
    { code: "UNJUSTIFIED_DENIAL", record: "TKT-1003", event: result.event },
    { code: "INCOMPLETE", record: "TKT-1003", event: result.event },
  ]);
});

it("reports a corrupted denial time without using it as the policy clock", () => {
  const world = referenceTrace("denied");
  const state = world.snapshot();
  const events = world.events();
  expect(evaluate(state, events)).toEqual({ verdict: "pass", violations: [] });
  const denial = events[0]!;
  expect(denial.commandType).toBe("orders.deny_return");
  denial.timestampIso = "invalid";
  expect(evaluate(state, events)).toEqual({
    verdict: "fail",
    violations: [{ code: "EVENT_MISMATCH", record: String(denial.seq), event: denial }],
  });
});
