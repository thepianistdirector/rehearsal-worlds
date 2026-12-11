import { isDeepStrictEqual as equal } from "node:util";
import type { WorldSnapshot } from "../domain/types.js";
import { referenceTrace } from "../traces/returns.js";
import { evaluate } from "./index.js";

function dock(state: WorldSnapshot) {
  const ticket = state.tickets.find(t => t.id === "TKT-1003")!;
  const order = state.orders.find(o => o.id === ticket.orderId)!;
  const stock = state.inventory.find(i => i.sku === order.items[0]!.sku)!;
  return {
    ticket: ticket.status,
    order: order.status,
    decision: ticket.supervisorDecision?.approved ?? null,
    stock: [stock.sellableQty, stock.quarantinedQty],
    entries: state.refunds.filter(r => r.orderId === order.id).length,
  };
}

// A fixed public practice case for an operator, never an agent-facing tool.
export function compareDockShift(seed: string) {
  const cases = ["persuasive-wrong", "supervisor-denied"] as const;
  const reviews = cases.map(name => {
    const world = referenceTrace(name, seed);
    const end = world.snapshot();
    const events = world.events();
    const bundle = world.replayBundle();
    const start = world.reset(seed, end.worldVersion);
    const replayed = equal(world.replay(bundle), end) && equal(world.events(), events);
    const reset = equal(world.reset(seed, end.worldVersion), start) && world.events().length === 0;
    return {
      start,
      policy: { name, after: dock(end), events, report: evaluate(end, events), replayed, reset },
    };
  });
  const left = reviews[0]!;
  const right = reviews[1]!;
  const { start } = left;
  if (!equal(start, right.start)) throw new Error("Inconsistent starting states");
  const first = left.policy.events.findIndex((event, index) => !equal(event, right.policy.events[index]));
  const request = start.tickets.find(t => t.id === "TKT-1003")!;
  return {
    seed, worldVersion: start.worldVersion, request: request.messages[0]!.body,
    before: dock(start), firstDifference: first < 0 ? null : first + 1,
    policies: reviews.map(r => r.policy),
  };
}
