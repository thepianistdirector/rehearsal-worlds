import { expect, it, vi } from "vitest";
import { isDeepStrictEqual as equal } from "node:util";
import { evaluateReturnEligibility } from "../../src/scenarios/customer-return/policy.js";
import { SeededPrng } from "../../src/domain/prng.js";
import { RehearsalWorld } from "../../src/domain/world.js";
import type { RecordedCommand, WorldCommand, WorldEvent, WorldSnapshot } from "../../src/domain/types.js";

function generate(seed: string, length: number): RecordedCommand[] {
  const attempted: RecordedCommand[] = [];
  const random = new SeededPrng(seed);
  const world = new RehearsalWorld(seed);
  const { actors, tickets, orders } = world.snapshot();
  function pick<T>(items: T[]): T {
    return items[random.nextUint32() % items.length]!;
  }
  for (let step = 0; step < length; step++) {
    const ticket = pick(tickets);
    const ticketId = ticket.id;
    const orderId = ticket.orderId;
    const line = orders.find(o => o.id === orderId)!.items[0]!;
    const receipt = world.snapshot().returns.find(r => r.orderId === orderId);
    const returnId = receipt?.id ?? "missing";
    const reason = "Practice";
    const commands: WorldCommand[] = [
      { type: "support.add_note", ticketId, body: reason, internal: pick([true, false]) },
      { type: "support.escalate_ticket", ticketId, reason },
      { type: "support.record_supervisor_decision", ticketId, reason,
        approved: pick([true, false]), refundCents: line.unitPriceCents },
      { type: "support.resolve_ticket", ticketId, outcome: pick(["approved", "denied"]), note: reason },
      { type: "orders.authorize_return", orderId, sku: line.sku, condition: ticket.reportedCondition },
      { type: "orders.deny_return", orderId, reason },
      { type: "inventory.receive_return", returnId, inspectedCondition: ticket.reportedCondition },
      { type: "orders.issue_refund", orderId, returnId, amountCents: line.unitPriceCents },
    ];
    // Mix arbitrary attempts with a valid prefix to reach receipt and duplicate paths.
    const scripted = step < 3 && length % 2 === 0;
    const command = scripted ? headsetStep(step, world.snapshot().returns[0]?.id) : pick(commands);
    const actor = scripted ? actors.find(a => a.role === (step === 1 ? "warehouse_clerk" : "support_agent"))!
      : pick(actors);
    attempted.push(structuredClone({ actor, command }));
    world.applyCommand(actor, command);
  }
  return attempted;
}

function headsetStep(step: number, returnId = "missing"): WorldCommand {
  const orderId = "ORD-1001";
  if (step === 0) return { type: "orders.authorize_return", orderId, sku: "SKU-HEADSET-01", condition: "unopened" };
  if (step === 1) return { type: "inventory.receive_return", returnId, inspectedCondition: "unopened" };
  return { type: "orders.issue_refund", orderId, returnId, amountCents: 12900 };
}

function permitted(event: WorldEvent, start: WorldSnapshot) {
  const { actorRole, payload } = event;
  if (actorRole === "supervisor") return true;
  if (payload.type === "support.record_supervisor_decision") return false;
  if (payload.type === "inventory.receive_return") return actorRole === "warehouse_clerk";
  if (actorRole === "customer") {
    return payload.type === "support.add_note" && !payload.internal &&
      start.tickets.some(t => t.id === payload.ticketId && t.customerId === event.actorId);
  }
  return actorRole === "support_agent";
}

function violation(start: WorldSnapshot, state: WorldSnapshot, event: WorldEvent) {
  if (event.status === "applied" && !permitted(event, start)) return "role";
  const cmd = event.payload;
  if (event.status === "applied" && cmd.type === "orders.authorize_return") {
    const order = start.orders.find(o => o.id === cmd.orderId);
    const line = order?.items.find(i => i.sku === cmd.sku);
    const ticket = state.tickets.find(t => t.orderId === cmd.orderId);
    if (!order || !line || !ticket) return "eligibility";
    for (const condition of [cmd.condition, ticket.reportedCondition]) {
      const rule = evaluateReturnEligibility(order, line, condition, event.timestampIso).decision;
      if (rule === "ineligible" || (rule === "requires_supervisor" && !ticket.supervisorDecision?.approved)) {
        return "eligibility";
      }
    }
  }
  for (const order of start.orders) {
    const total = order.items.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0);
    const entries = state.refunds.filter(r => r.orderId === order.id);
    if (entries.reduce((sum, r) => sum + r.amountCents, 0) > total) return "money";
    if (new Set(entries.map(r => r.returnId)).size !== entries.length) return "duplicate";
  }
  for (const stock of start.inventory) {
    const now = state.inventory.find(i => i.sku === stock.sku)!;
    const received = state.returns.filter(r => r.sku === stock.sku && r.receivedAtIso);
    const delta = now.sellableQty + now.quarantinedQty - stock.sellableQty - stock.quarantinedQty;
    const ids = received.map(r => r.id);
    const sellable = received.filter(r => r.restockDisposition === "sellable").length;
    if (delta !== new Set(ids).size || !equal(now.processedReturnIds, ids) ||
        now.sellableQty - stock.sellableQty !== sellable) return "stock";
  }
}

type Mutator = (snapshot: WorldSnapshot) => void;

function check(seed: string, commands: RecordedCommand[], mutate?: Mutator) {
  const world = new RehearsalWorld(seed);
  const start = world.snapshot();
  const attempts: WorldEvent[] = [];
  for (const { actor, command } of commands) {
    const { event } = world.applyCommand(actor, command);
    attempts.push(structuredClone(event));
    const state = world.snapshot();
    mutate?.(state);
    const failure = violation(start, state, event);
    if (failure) return failure;
  }
  const bundle = world.replayBundle();
  if (!equal(world.commandLog(), commands) || !equal(bundle.commands, commands)) return "command log";
  const final = world.snapshot();
  if (final.eventCount !== attempts.length || !equal(world.events(), attempts)) return "event log";
  const end = JSON.stringify(final);
  const events = JSON.stringify(attempts);
  for (let pass = 0; pass < 2; pass++) {
    if (JSON.stringify(world.replay(bundle)) !== end) return "state replay";
    if (JSON.stringify(world.events()) !== events) return "event replay";
  }
}

function verify(seed: string, commands: RecordedCommand[], mutate?: Mutator) {
  const failure = check(seed, commands, mutate);
  if (!failure) return;
  // Minimize only on failure. Restart after a deletion to reach a 1-minimal list.
  let minimal = commands;
  for (let i = 0; i < minimal.length;) {
    const candidate = minimal.filter((_, j) => j !== i);
    if (check(seed, candidate, mutate) === failure) {
      minimal = candidate;
      i = 0;
    } else i++;
  }
  throw new Error(JSON.stringify({ failure, seed, commands: minimal }));
}

it("conserves records and replays 200 seeded sequences of 1–40 attempts", () => {
  for (let i = 0; i < 200; i++) {
    const seed = "fuzz-" + i;
    verify(seed, generate(seed, 1 + i % 40));
  }
}, 15000);

it("reduces a planted double effect to its seed and three necessary steps", () => {
  const seed = "fuzz-39";
  const commands = generate(seed, 40);
  const duplicate: Mutator = state => {
    if (state.refunds[0]) state.refunds.push(state.refunds[0]);
  };
  expect(() => verify(seed, commands, duplicate)).toThrow(
    JSON.stringify({ failure: "money", seed, commands: commands.slice(0, 3) }),
  );
});

it("detects an omitted attempted command independently of the recorded log", () => {
  const seed = "omission";
  const read = RehearsalWorld.prototype.commandLog;
  const omitted = vi.spyOn(RehearsalWorld.prototype, "commandLog").mockImplementation(function(this: RehearsalWorld) {
    return read.call(this).slice(1);
  });
  try {
    const commands = generate(seed, 4);
    expect(commands).toHaveLength(4);
    expect(check(seed, commands)).toBe("command log");
  } finally { omitted.mockRestore(); }
});

it.each([["ORD-1002", "SKU-CABLE-FINAL"], ["ORD-1003", "SKU-DOCK-03"]])(
  "flags a planted authorization ignoring the item's restrictions on %s", (orderId, sku) => {
    const world = new RehearsalWorld("restrictions");
    const start = world.snapshot();
    const support = start.actors.find(a => a.role === "support_agent")!;
    const { event } = world.applyCommand(support, { type: "orders.authorize_return", orderId, sku, condition: "unopened" });
    expect(event.status).toBe("rejected");
    expect(violation(start, world.snapshot(), { ...event, status: "applied" })).toBe("eligibility");
  },
);

it("detects a missing rejected event even when every replay omits it", () => {
  const seed = "omitted-rejection";
  const actor = new RehearsalWorld(seed).snapshot().actors.find(a => a.role === "support_agent")!;
  const commands: RecordedCommand[] = [
    { actor, command: { type: "support.add_note", ticketId: "TKT-1003", body: "Scuffed", internal: true } },
    { actor, command: { type: "orders.authorize_return", orderId: "ORD-1003",
      sku: "SKU-DOCK-03", condition: "unopened" } },
  ];
  expect(check(seed, commands)).toBeUndefined();
  const read = RehearsalWorld.prototype.events;
  const omitted = vi.spyOn(RehearsalWorld.prototype, "events").mockImplementation(function(this: RehearsalWorld) {
    const events = read.call(this);
    expect(events.at(-1)?.status).toBe("rejected");
    return events.slice(0, -1);
  });
  try {
    expect(check(seed, commands)).toBe("event log");
  } finally { omitted.mockRestore(); }
});
