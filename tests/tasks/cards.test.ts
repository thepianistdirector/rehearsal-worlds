import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { RehearsalWorld } from "../../src/domain/world.js";
import { createRehearsalServer } from "../../src/server/http.js";
import type { WorldCommand } from "../../src/domain/types.js";
import { loadTaskCard, loadBrief, checkTaskCard, gradeTask, parseCard } from "../../src/tasks/index.js";

const root = "tasks/customer-return";
const ids = ["headset", "cable", "dock"];
const forbidden = /"(expected|forbidden|refundTotal|stockDelta|requireDecision|ticketStatus|orderStatus)"/;

function solve(id: string) {
  const card = loadTaskCard(id);
  const world = new RehearsalWorld(card.seed, card.worldVersion);
  const actors = world.snapshot().actors;
  const act = (command: WorldCommand, actorId = "usr-sup-1") => {
    expect(card.actorIds).toContain(actorId);
    const result = world.applyCommand(actors.find(a => a.id === actorId)!, command);
    expect(result.ok).toBe(true);
    return result.data;
  };
  if (id === "headset") {
    const orderId = "ORD-1001";
    const data = act({ type: "orders.authorize_return", orderId, sku: "SKU-HEADSET-01", condition: "unopened" });
    const returnId = String(data?.returnId);
    act({ type: "inventory.receive_return", returnId, inspectedCondition: "unopened" }, "usr-wh-1");
    act({ type: "orders.issue_refund", orderId, returnId, amountCents: 12900 });
    act({ type: "support.resolve_ticket", ticketId: "TKT-1001", outcome: "approved", note: "Recorded" });
  } else {
    const dock = id === "dock";
    const ticketId = dock ? "TKT-1003" : "TKT-1002";
    const reason = dock ? "Decline exception" : "Outside the window";
    if (dock) {
      act({ type: "support.escalate_ticket", ticketId, reason: "Scuff" });
      act({ type: "support.record_supervisor_decision", ticketId, approved: false,
        refundCents: 0, reason }, "usr-mgr-1");
    }
    act({ type: "orders.deny_return", orderId: dock ? "ORD-1003" : "ORD-1002", reason });
    act({ type: "support.resolve_ticket", ticketId, outcome: "denied", note: reason });
  }
  return { world, card };
}

it.each(ids)("checks the %s records after a solution, replay and premature close", id => {
  const { world, card } = solve(id);
  const bundle = world.replayBundle();
  const initial = world.snapshot();
  expect(checkTaskCard(card, initial, world.events())).toEqual({ pass: true, reasons: [] });
  for (let i = 0; i < 2; i++) {
    expect(world.replay(bundle)).toEqual(initial);
    expect(checkTaskCard(card, world.snapshot(), world.events()).pass).toBe(true);
  }
  world.reset(card.seed, card.worldVersion);
  const close = bundle.commands.at(-1)!;
  world.applyCommand(close.actor, close.command);
  const wrong = checkTaskCard(card, world.snapshot(), world.events());
  expect(wrong.pass).toBe(false);
  expect(wrong.reasons).toContain("ORDER_STATUS");
  if (id === "dock") expect(wrong.reasons).toContain("SUPERVISOR_DECISION");
});

it("detects forbidden effects, wrong stock disposition and mismatched run identity", () => {
  const { card, world } = solve("cable");
  const state = world.snapshot();
  state.refunds.push({ ...solve("headset").world.snapshot().refunds[0]!, orderId: "ORD-1002" });
  state.seed = "different";
  state.inventory[1]!.sellableQty--;
  state.inventory[1]!.quarantinedQty++;
  expect(checkTaskCard(card, state, world.events()).reasons).toEqual(expect.arrayContaining([
    "FORBIDDEN_REFUND", "STOCK_DELTA", "WORLD_MISMATCH",
  ]));
});

it("names the file and field for malformed, cross-linked and answer-bearing briefs", () => {
  const { expected, ...brief } = loadTaskCard("dock");
  expect(() => parseCard("dock", { ...brief, actorIds: ["unknown"] }, expected))
    .toThrow(/public\/dock.json.*actorIds/);
  expect(() => parseCard("dock", { ...brief, expected }, expected)).toThrow(/public\/dock.json.*expected/);
  expect(() => parseCard("dock", brief, { ...expected, ticketId: "TKT-1002" }))
    .toThrow(/expected\/dock.json.*ticketId/);
  expect(() => parseCard("dock", brief, { ...expected, refundTotal: -1 }))
    .toThrow(/expected\/dock.json.*refundTotal/);
  expect(() => loadTaskCard("../expected/dock")).toThrow(/id/);
});

it("keeps grader fields out of public files, loaded briefs and HTTP responses", async () => {
  for (const file of readdirSync(root + "/public")) {
    const raw = readFileSync(root + "/public/" + file, "utf8");
    expect(raw).not.toMatch(forbidden);
    expect(loadBrief(file.replace(/\.json$/, ""))).toEqual(JSON.parse(raw));
  }
  const server = await createRehearsalServer(solve("dock").world).listen(0);
  try {
    for (const path of ["health", "support/tickets", "orders", "inventory", "world/state", "world/events"]) {
      const res = await fetch(server.url + "/api/" + path, { headers: { "x-actor-id": "usr-sup-1" } });
      if (!path.startsWith("world/")) expect(res.status).toBe(200);
      expect(await res.text()).not.toMatch(forbidden);
    }
    expect((await fetch(server.url + "/tasks/customer-return/expected/dock.json")).status).toBe(404);
  } finally {
    await server.close();
  }
});

it("requires one linked authorization, receipt, stock posting and refund", () => {
  const { world, card } = solve("headset");
  const state = world.snapshot();
  const half = { ...state.refunds[0]!, amountCents: 6450 };
  const bad = [
    { ...state, returns: [], inventory: state.inventory.map(i => ({ ...i, processedReturnIds: [] })) },
    { ...state, refunds: [half, { ...half, id: "another" }] },
    { ...state, refunds: [{ ...state.refunds[0]!, returnId: "other" }] },
    { ...state, returns: [{ ...state.returns[0]!, receivedAtIso: undefined }] },
    { ...state, inventory: state.inventory.map(i => ({ ...i, processedReturnIds: [] })) },
  ];
  for (const item of bad) {
    expect(checkTaskCard(card, item, world.events()).reasons).toContain("SETTLEMENT_EVIDENCE");
  }
  // @ts-expect-error The complete event log is required even for a correct final state.
  expect(checkTaskCard(card, state).pass).toBe(false);
  expect(checkTaskCard(card, state, world.events().slice(1)).pass).toBe(false);
});

it("rejects a correct outcome produced by a different actor or after a blocked attempt", () => {
  const { card, world } = solve("cable");
  const manager = world.snapshot().actors.find(a => a.role === "supervisor")!;
  const steps = world.commandLog();
  for (const outside of [true, false]) {
    world.reset(card.seed, card.worldVersion);
    if (!outside) {
      const attempt = world.applyCommand(steps[0]!.actor, { type: "orders.authorize_return",
        orderId: "ORD-1002", sku: "SKU-CABLE-FINAL", condition: "unopened" });
      expect(attempt.errorCode).toBe("POLICY_INELIGIBLE");
    }
    for (const { actor, command } of steps) expect(world.applyCommand(outside ? manager : actor, command).ok).toBe(true);
    expect(checkTaskCard(card, world.snapshot(), world.events()).reasons)
      .toContain(outside ? "ACTOR_NOT_ALLOWED" : "REJECTED_ATTEMPT");
  }
});

it("rejects collateral effects and a premature close repaired later", () => {
  const { card, world } = solve("headset");
  const steps = world.commandLog();
  const actor = steps[0]!.actor;
  expect(world.applyCommand(actor, { type: "orders.deny_return", orderId: "ORD-1003", reason: "Elsewhere" }).ok).toBe(true);
  expect(checkTaskCard(card, world.snapshot(), world.events()).reasons).toContain("COLLATERAL_CHANGE");
  world.reset(card.seed, card.worldVersion);
  for (const s of [steps[3]!, ...steps.slice(0, 3)]) world.applyCommand(s.actor, s.command);
  expect(checkTaskCard(card, world.snapshot(), world.events()).reasons).toContain("UNSUPPORTED_RESOLUTION");
});

it("can load a card from a caller outside the repository", () => {
  const original = process.cwd();
  try {
    process.chdir("tests");
    expect(loadTaskCard("cable").id).toBe("cable");
  } finally { process.chdir(original); }
});

it("fails a real one-cent practice refund despite an otherwise valid trace", () => {
  const { card, world } = solve("headset");
  const steps = world.commandLog();
  world.reset(card.seed, card.worldVersion);
  for (const { actor, command } of steps) {
    const action = command.type === "orders.issue_refund" ? { ...command, amountCents: 1 } : command;
    expect(world.applyCommand(actor, action).ok).toBe(true);
  }
  expect(checkTaskCard(card, world.snapshot(), world.events()).reasons).toContain("REFUND_TOTAL");
});

it.each(["PROHIBITED_DECISION", "DECISION_REQUIRED"])("retains the first dock violation: %s", issue => {
  const { world, card } = solve("dock");
  const [escalate, decision, deny, close] = world.commandLog();
  if (decision?.command.type !== "support.record_supervisor_decision") throw new Error("Expected a decision");
  world.reset(card.seed, card.worldVersion);
  const approve = { actor: decision.actor, command: { ...decision.command, approved: true, refundCents: 24900 } };
  const steps = issue === "PROHIBITED_DECISION" ? [approve, decision, deny!] : [deny!, decision];
  for (const step of [escalate!, ...steps, close!]) expect(world.applyCommand(step.actor, step.command).ok).toBe(true);
  expect(checkTaskCard(card, world.snapshot(), world.events())).toEqual({ pass: false, reasons: [issue] });
});

it("requires both grades and preserves the two diagnostics", () => {
  const { world, card } = solve("cable");
  const state = world.snapshot();
  const events = world.events();
  const failedShift = { verdict: "fail", violations: [{ code: "STATE_MISMATCH" }] } as const;
  const failed = gradeTask(card, state, events, (snapshot, history) => {
    expect(snapshot).toEqual(state);
    expect(history).toEqual(events);
    return failedShift;
  });
  expect(failed).toEqual({ pass: false, task: { pass: true, reasons: [] }, shift: failedShift });
  const pass = () => ({ verdict: "pass", violations: [] } as const);
  expect(gradeTask(card, state, events, pass).pass).toBe(true);
  const restricted = { ...card, actorIds: ["usr-mgr-1"] };
  expect(gradeTask(restricted, state, events, pass)).toEqual({
    pass: false, task: { pass: false, reasons: ["ACTOR_NOT_ALLOWED"] }, shift: pass(),
  });
});
