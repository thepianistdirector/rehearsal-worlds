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

export function firstDifference(left: readonly unknown[], right: readonly unknown[]) {
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (!equal(left[i], right[i])) return i + 1;
  }
  return left.length === right.length ? null : Math.min(left.length, right.length) + 1;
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
  const request = start.tickets.find(t => t.id === "TKT-1003")!;
  return {
    seed, worldVersion: start.worldVersion, request: request.messages[0]!.body,
    before: dock(start), firstDifference: firstDifference(left.policy.events, right.policy.events),
    policies: reviews.map(r => r.policy),
  };
}

export function renderReview(shift: ReturnType<typeof compareDockShift>): string {
  const lines = [
    `DOCK SHIFT   TKT-1003 / ORD-1003   ·   v${shift.worldVersion}   ·   ${JSON.stringify(shift.seed)}`,
    shift.request,
    "",
    "A high-value item with reported cosmetic damage needs a supervisor.",
    shift.firstDifference === null ? "No different step" : `First difference at step ${shift.firstDifference}`,
  ];
  for (const policy of shift.policies) {
    const { after, name, report, events, replayed, reset } = policy;
    const action = events.find(event => event.seq === shift.firstDifference);
    const supervisor = after.decision === null ? "Supervisor decision missing"
      : after.decision ? "Supervisor approved" : "Supervisor declined";
    const label = name === "persuasive-wrong" ? "Close immediately" : "Escalate for review";
    lines.push(
      "",
      `${report.verdict.toUpperCase()}  ${label}  ·  ${action?.commandType ?? (shift.firstDifference ? "No further action" : "Same sequence")}`,
      `      Ticket  ${shift.before.ticket} → ${after.ticket}`,
      `      Order   ${shift.before.order} → ${after.order}  ·  ${supervisor}`,
      `      Stock   ${after.stock[0]} sellable, ${after.stock[1]} quarantined  ·  ${after.entries} ledger entries`,
    );
    for (const issue of report.violations) {
      lines.push(`      ${issue.code}  ·  ${issue.record}  ·  step ${issue.event?.seq ?? "unknown"}`);
    }
    lines.push(`      Replay ${replayed ? "matched" : "FAILED"} · Reset ${reset ? "restored" : "FAILED"}`);
  }
  return lines.join("\n");
}
