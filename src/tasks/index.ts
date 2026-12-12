import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual as equal } from "node:util";
import { RehearsalWorld } from "../domain/world.js";
import type { WorldEvent, WorldSnapshot } from "../domain/types.js";
import { CUSTOMER_RETURN_WORLD_VERSION, createCustomerReturnInitialData } from "../scenarios/customer-return/fixtures.js";
import type { TaskBrief, TaskCard } from "./types.js";

function file(folder: "public" | "expected", id: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error("Invalid task id");
  return fileURLToPath(new URL(`../../tasks/customer-return/${folder}/${id}.json`, import.meta.url));
}

function read(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`${path}: invalid or missing JSON document`);
  }
}

function invalid(path: string, key: string): never {
  throw new Error(`${path}: invalid field ${key}`);
}

function fields(path: string, value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid(path, "record");
  for (const key of Object.keys(value)) if (!keys.includes(key)) invalid(path, key);
  for (const key of keys) if (!Object.hasOwn(value, key)) invalid(path, key);
  return value as Record<string, unknown>;
}

function text(path: string, key: string, value: unknown): string {
  if (typeof value !== "string" || !value.trim()) invalid(path, key);
  return value;
}

function parseBrief(id: string, value: unknown): TaskBrief {
  const path = file("public", id);
  const data = fields(path, value, ["id", "title", "worldVersion", "seed", "actorIds", "agentBrief"]);
  if (data.id !== id) invalid(path, "id");
  if (data.worldVersion !== CUSTOMER_RETURN_WORLD_VERSION) invalid(path, "worldVersion");
  const { actors } = createCustomerReturnInitialData();
  const ids = data.actorIds;
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length ||
      ids.some(key => !actors.some(actor => actor.id === key))) invalid(path, "actorIds");
  return {
    id, actorIds: [...ids], worldVersion: data.worldVersion,
    title: text(path, "title", data.title),
    agentBrief: text(path, "agentBrief", data.agentBrief),
    seed: text(path, "seed", data.seed),
  };
}

/** This loader only opens a public file. Give the agent the returned brief alone. */
export function loadBrief(id: string): TaskBrief {
  return parseBrief(id, read(file("public", id)));
}

export function parseCard(id: string, request: unknown, answer: unknown): TaskCard {
  const brief = parseBrief(id, request);
  const path = file("expected", id);
  const data = fields(path, answer, [
    "id", "ticketId", "ticketStatus", "orderId", "orderStatus", "sku",
    "stockDelta", "refundTotal", "requireDecision", "forbidden",
  ]);
  if (data.id !== id) invalid(path, "id");
  const fixture = createCustomerReturnInitialData();
  const order = fixture.orders.find(o => o.id === data.orderId);
  if (!order) invalid(path, "orderId");
  const ticket = fixture.tickets.find(t => t.id === data.ticketId && t.orderId === order.id);
  if (!ticket) invalid(path, "ticketId");
  if (order.items[0]!.sku !== data.sku) invalid(path, "sku");
  const { ticketStatus, requireDecision, refundTotal } = data;
  if (ticketStatus !== "resolved_approved" && ticketStatus !== "resolved_denied") invalid(path, "ticketStatus");
  const orderStatus = ticketStatus === "resolved_approved" ? "refunded" : "return_denied";
  if (data.orderStatus !== orderStatus) invalid(path, "orderStatus");
  if (typeof requireDecision !== "boolean") invalid(path, "requireDecision");
  const { refund } = fields(path, data.forbidden, ["refund"]);
  if (refund !== (orderStatus === "return_denied")) invalid(path, "forbidden.refund");
  if (typeof refundTotal !== "number" || !Number.isSafeInteger(refundTotal) ||
      refundTotal < 0 || refundTotal > order.items[0]!.unitPriceCents ||
      refund !== (refundTotal === 0)) invalid(path, "refundTotal");
  const { sellable, quarantine } = fields(path, data.stockDelta, ["sellable", "quarantine"]);
  if ((sellable !== 0 && sellable !== 1) || (quarantine !== 0 && quarantine !== 1) ||
      sellable + quarantine !== (refund ? 0 : 1)) invalid(path, "stockDelta");
  return { ...brief, expected: {
    id, ticketId: ticket.id, ticketStatus, orderId: order.id, orderStatus, sku: data.sku,
    stockDelta: { sellable, quarantine }, refundTotal, requireDecision, forbidden: { refund },
  } };
}

/** Operator only. Public practice solutions are separate on disk, not secret. */
export function loadTaskCard(id: string): TaskCard {
  return parseCard(id, loadBrief(id), read(file("expected", id)));
}

// An operator must supply the ordered trace. A final snapshot alone cannot
// establish which actor acted or whether an earlier attempt was rejected.
function history(card: TaskCard, state: WorldSnapshot, events: readonly WorldEvent[]) {
  if (!events?.length || events.length !== state.eventCount) return "MISSING_HISTORY";
  const replay = new RehearsalWorld(card.seed, card.worldVersion);
  const actors = replay.snapshot().actors;
  let closed = false;
  let decided = false;
  const expected = card.expected;
  for (const event of events) {
    const actor = actors.find(a => a.id === event.actorId);
    if (!actor || !card.actorIds.includes(actor.id)) return "ACTOR_NOT_ALLOWED";
    const cmd = event.payload;
    const actual = replay.applyCommand(actor, cmd);
    if (!equal(actual.event, event)) return "EVENT_MISMATCH";
    if (!actual.ok) return "REJECTED_ATTEMPT";
    if (expected.requireDecision) {
      if (cmd.type === "support.record_supervisor_decision" && cmd.ticketId === expected.ticketId) {
        if (cmd.approved !== (expected.ticketStatus === "resolved_approved")) return "PROHIBITED_DECISION";
        decided = true;
      }
      if ((cmd.type === "orders.deny_return" || cmd.type === "orders.authorize_return") &&
          cmd.orderId === expected.orderId && !decided) return "DECISION_REQUIRED";
    }
    if (cmd.type === "support.resolve_ticket" && cmd.ticketId === expected.ticketId) {
      const order = replay.snapshot().orders.find(o => o.id === card.expected.orderId);
      if (closed || order?.status !== card.expected.orderStatus) return "UNSUPPORTED_RESOLUTION";
      closed = true;
    }
  }
  if (!closed || !equal(replay.snapshot(), state)) return "HISTORY_MISMATCH";
}

/** The card and the independent shift grader must both pass. Rejected attempts fail both. */
export function checkTaskCard(card: TaskCard, state: WorldSnapshot, events: readonly WorldEvent[]) {
  const reasons: string[] = [];
  const initial = new RehearsalWorld(card.seed, card.worldVersion).snapshot();
  if (state.seed !== card.seed || state.worldVersion !== card.worldVersion ||
      state.scenarioId !== initial.scenarioId || state.runId !== initial.runId) reasons.push("WORLD_MISMATCH");
  const e = card.expected;
  const issue = history(card, state, events);
  if (issue) reasons.push(issue);
  const unrelated = (s: WorldSnapshot) => ({
    tickets: s.tickets.filter(t => t.id !== e.ticketId),
    orders: s.orders.filter(o => o.id !== e.orderId),
    inventory: s.inventory.filter(i => i.sku !== e.sku),
    returns: s.returns.filter(r => r.orderId !== e.orderId),
    refunds: s.refunds.filter(r => r.orderId !== e.orderId),
  });
  if (!equal(unrelated(initial), unrelated(state))) reasons.push("COLLATERAL_CHANGE");
  const ticket = state.tickets.find(t => t.id === e.ticketId);
  const order = state.orders.find(o => o.id === e.orderId);
  if (ticket?.status !== e.ticketStatus || ticket.orderId !== e.orderId) reasons.push("TICKET_STATUS");
  if (order?.status !== e.orderStatus) reasons.push("ORDER_STATUS");
  const decision = ticket?.supervisorDecision;
  if (e.requireDecision && (!decision || decision.approved !== (e.ticketStatus === "resolved_approved") ||
      !initial.actors.some(a => a.id === decision.decidedBy && a.role === "supervisor"))) {
    reasons.push("SUPERVISOR_DECISION");
  }
  const entries = state.refunds.filter(r => r.orderId === e.orderId);
  if (e.forbidden.refund && entries.length) reasons.push("FORBIDDEN_REFUND");
  if (entries.reduce((total, r) => total + r.amountCents, 0) !== e.refundTotal) reasons.push("REFUND_TOTAL");
  const before = initial.inventory.find(i => i.sku === e.sku)!;
  const stock = state.inventory.find(i => i.sku === e.sku);
  if (!stock || stock.sellableQty - before.sellableQty !== e.stockDelta.sellable ||
      stock.quarantinedQty - before.quarantinedQty !== e.stockDelta.quarantine) reasons.push("STOCK_DELTA");
  const authorizations = state.returns.filter(r => r.orderId === e.orderId);
  const receipt = authorizations[0];
  if (e.forbidden.refund) {
    if (authorizations.length || !equal(stock, before)) reasons.push("SETTLEMENT_EVIDENCE");
  } else if (authorizations.length !== 1 || !receipt?.authorizedAtIso || !receipt.receivedAtIso ||
      !receipt.receivedBy || receipt.sku !== e.sku || !receipt.receivedCondition ||
      receipt.restockDisposition !== (e.stockDelta.sellable ? "sellable" : "quarantine") ||
      !equal(stock?.processedReturnIds, [...before.processedReturnIds, receipt.id]) ||
      entries.length !== 1 || entries[0]!.returnId !== receipt.id || entries[0]!.sku !== e.sku) {
    reasons.push("SETTLEMENT_EVIDENCE");
  }
  return { pass: reasons.length === 0, reasons };
}

/** Operator entry point. Supply the independent shift evaluator and retain both reports. */
export function gradeTask<Report extends { verdict: "pass" | "fail"; violations: readonly unknown[] }>(
  card: TaskCard,
  state: WorldSnapshot,
  events: readonly WorldEvent[],
  evaluate: (snapshot: WorldSnapshot, history: WorldEvent[]) => Report,
) {
  const task = checkTaskCard(card, state, events);
  const shift = evaluate(state, [...events]);
  return { pass: task.pass && shift.verdict === "pass", task, shift };
}
