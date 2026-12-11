import { expect, it } from "vitest";
import { SeededPrng } from "../../src/domain/prng.js";
import { RehearsalWorld } from "../../src/domain/world.js";
import type { RecordedCommand, WorldCommand, WorldEvent, WorldSnapshot } from "../../src/domain/types.js";

function generate(seed: string, length: number): RecordedCommand[] {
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
    world.applyCommand(actor, command);
  }
  return world.commandLog();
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
    if (delta !== new Set(received.map(r => r.id)).size) return "stock";
  }
}

type Mutator = (snapshot: WorldSnapshot) => void;

function check(seed: string, commands: RecordedCommand[], mutate?: Mutator) {
  const world = new RehearsalWorld(seed);
  const start = world.snapshot();
  for (const { actor, command } of commands) {
    const { event } = world.applyCommand(actor, command);
    const state = world.snapshot();
    mutate?.(state);
    const failure = violation(start, state, event);
    if (failure) return failure;
  }
  const bundle = world.replayBundle();
  const end = JSON.stringify(world.snapshot());
  const events = JSON.stringify(world.events());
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
