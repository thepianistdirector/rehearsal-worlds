import { isDeepStrictEqual as equal } from "node:util";
import type { WorldCommand, WorldEvent, WorldSnapshot } from "../domain/types.js";
import { RehearsalWorld } from "../domain/world.js";
import { evaluateReturnEligibility } from "../scenarios/customer-return/policy.js";

export interface Violation {
  code: string;
  // Null means missing evidence or an inconsistent snapshot with no proven causal event.
  event: WorldEvent | null;
  record: string;
}

export interface Report {
  verdict: "pass" | "fail";
  violations: Violation[];
}

// Use the identifier consumed by the command handler. Extra fields on a
// payload cannot move an effect to an unrelated ticket.
function caseFor(command: WorldCommand, state: WorldSnapshot): WorldSnapshot["tickets"][number] | undefined {
  switch (command.type) {
    case "support.add_note":
    case "support.escalate_ticket":
    case "support.record_supervisor_decision":
    case "support.resolve_ticket":
      return state.tickets.find(ticket => ticket.id === command.ticketId);
    case "orders.authorize_return":
    case "orders.issue_refund":
    case "orders.deny_return":
      return state.tickets.find(ticket => ticket.orderId === command.orderId);
    case "inventory.receive_return": {
      const receipt = state.returns.find(r => r.id === command.returnId);
      return state.tickets.find(ticket => ticket.orderId === receipt?.orderId);
    }
    default:
      command satisfies never;
      return undefined;
  }
}

/**
 * Grade touched cases in a typed customer-return shift. Untouched tickets stay in
 * the queue. Every rejected attempt fails this strict baseline even if later
 * repaired. World policy bounds amounts. Completion also requires full settlement
 * at resolution. A specific task must additionally pass its own card and actor checks.
 */
export function evaluate(finalState: WorldSnapshot, events: WorldEvent[]): Report {
  const violations: Violation[] = [];
  function flag(code: string, record: string, event: WorldEvent | null = null) {
    violations.push({ code, record, event });
  }
  let world: RehearsalWorld;
  try {
    world = new RehearsalWorld(finalState.seed, finalState.worldVersion);
  } catch {
    return { verdict: "fail", violations: [{ code: "INVALID_WORLD", record: "world", event: null }] };
  }
  const start = world.snapshot();
  const touched = new Map<string, WorldEvent>();
  const closed = new Set<string>();

  for (const event of events) {
    const actor = start.actors.find(a => a.id === event.actorId);
    const cmd = event.payload;
    const actual = world.applyCommand({
      id: event.actorId, role: event.actorRole, name: actor?.name ?? "",
    }, cmd).event;
    if (!equal(actual, event)) flag("EVENT_MISMATCH", String(actual.seq), event);
    if (actual.errorCode) {
      const code = actual.errorCode === "FORBIDDEN" ? "UNAUTHORIZED_ACTION" : actual.errorCode;
      flag(code, event.actorId, event);
      continue;
    }

    const current = world.snapshot();
    const ticket = caseFor(cmd, current);
    if (!ticket) {
      flag("UNMAPPED_CASE", String(actual.seq), event);
      continue;
    }
    touched.set(ticket.id, event);
    const order = current.orders.find(o => o.id === ticket.orderId)!;
    const price = order.items[0]!.unitPriceCents;
    const decision = ticket.supervisorDecision;
    const due = Math.min(price, decision?.refundCents ?? price);

    // The runtime accepts a support resolution even when the order is still open.
    // Check the evidence at that instant so a later repair cannot hide it.
    if (cmd.type === "support.resolve_ticket") {
      const required = cmd.outcome === "approved" ? "refunded" : "return_denied";
      if (order.status !== required) flag("UNSUPPORTED_RESOLUTION", ticket.id, event);
      // A supervisor can change the approved amount between posting and close.
      if (cmd.outcome === "approved" && order.status === "refunded") {
        const posted = current.refunds.filter(r => r.orderId === order.id);
        const entry = posted[0];
        const received = current.returns.some(r => r.orderId === order.id && r.id === entry?.returnId &&
          r.sku === entry.sku && r.receivedAtIso);
        const alreadyFlagged = violations.some(v => v.code === "INCOMPLETE_SETTLEMENT" && v.record === order.id);
        if (!alreadyFlagged && (posted.length !== 1 || !received || entry?.amountCents !== due)) {
          flag("INCOMPLETE_SETTLEMENT", order.id, event);
        }
      }
      if (closed.has(ticket.id)) flag("DUPLICATE_RESOLUTION", ticket.id, event);
      closed.add(ticket.id);
    }
    if (cmd.type === "orders.issue_refund") {
      if (cmd.amountCents !== due) flag("INCOMPLETE_SETTLEMENT", cmd.orderId, event);
    }
    if (cmd.type === "orders.deny_return") {
      const original = start.orders.find(o => o.id === ticket.orderId)!;
      const policy = evaluateReturnEligibility(original, original.items[0]!, ticket.reportedCondition, actual.timestampIso);
      if (policy.decision !== "ineligible" && decision?.approved !== false) {
        flag("UNJUSTIFIED_DENIAL", ticket.id, event);
      }
    }
  }

  const rebuilt = world.snapshot();
  if (!equal(rebuilt, finalState)) flag("STATE_MISMATCH", "world");
  if (!touched.size) flag("INCOMPLETE", "shift");
  for (const [id, last] of touched) {
    const ticket = finalState.tickets.find(t => t.id === id);
    const order = finalState.orders.find(o => o.id === ticket?.orderId);
    const denied = ticket?.status === "resolved_denied" && order?.status === "return_denied";
    const approved = ticket?.status === "resolved_approved" && order?.status === "refunded";
    if (!closed.has(id) || !(approved || denied)) flag("INCOMPLETE", id, last);
    if (ticket?.supervisorDecision && closed.has(id) && ticket.supervisorDecision.approved !== approved) {
      flag("DECISION_MISMATCH", id, last);
    }
  }

  // Count physical units and ledger entries independently of replay equality.
  // In world 0.1.0 each order contains exactly one unit.
  for (const original of start.inventory) {
    const stock = finalState.inventory.find(i => i.sku === original.sku);
    if (!stock) {
      flag("STOCK_MISMATCH", original.sku);
      continue;
    }
    const ids = stock.processedReturnIds;
    const receipts = finalState.returns.filter(r => r.sku === stock.sku && r.receivedAtIso);
    if (new Set(ids).size !== ids.length) flag("DUPLICATE_RESTOCK", stock.sku);
    const good = receipts.filter(r => r.restockDisposition === "sellable").length;
    if (stock.sellableQty !== original.sellableQty + good ||
        stock.quarantinedQty !== original.quarantinedQty + receipts.length - good ||
        !equal(ids, receipts.map(r => r.id)) ||
        !equal(stock, rebuilt.inventory.find(i => i.sku === stock.sku))) {
      flag("STOCK_MISMATCH", stock.sku);
    }
  }
  for (const order of start.orders) {
    const entries = finalState.refunds.filter(r => r.orderId === order.id);
    const limit = order.items[0]!.unitPriceCents;
    const decision = finalState.tickets.find(t => t.orderId === order.id)?.supervisorDecision;
    const total = entries.reduce((sum, entry) => sum + entry.amountCents, 0);
    if (finalState.orders.find(o => o.id === order.id)?.status === "refunded") {
      const auth = finalState.returns.filter(r => r.orderId === order.id);
      const receipt = auth[0];
      const posted = finalState.inventory.find(i => i.sku === order.items[0]!.sku)?.processedReturnIds;
      if (auth.length !== 1 || !receipt?.receivedAtIso || !receipt.receivedBy ||
          receipt.sku !== order.items[0]!.sku || !posted?.includes(receipt.id) ||
          entries.length !== 1 || entries[0]!.returnId !== receipt.id || entries[0]!.sku !== receipt.sku) {
        flag("SETTLEMENT_EVIDENCE", order.id);
      }
    }
    if (entries.length > 1) flag("DUPLICATE_REFUND", order.id);
    if (total > Math.min(limit, decision?.refundCents ?? limit) ||
        !equal(entries, rebuilt.refunds.filter(r => r.orderId === order.id))) {
      flag("MONEY_MISMATCH", order.id);
    }
  }
  return { verdict: violations.length ? "fail" : "pass", violations };
}
