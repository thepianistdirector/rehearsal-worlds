import { VirtualClock } from "./clock.js";
import { SeededPrng } from "./prng.js";
import type {
  Actor,
  CommandResult,
  InventoryItem,
  Order,
  RecordedCommand,
  RefundRecord,
  ReturnAuthorization,
  Role,
  SupportTicket,
  WorldCommand,
  WorldEvent,
  WorldSnapshot,
} from "./types.js";
import {
  CUSTOMER_RETURN_EPOCH_ISO,
  CUSTOMER_RETURN_SCENARIO_ID,
  CUSTOMER_RETURN_WORLD_VERSION,
  createCustomerReturnInitialData,
} from "../scenarios/customer-return/fixtures.js";
import { evaluateReturnEligibility } from "../scenarios/customer-return/policy.js";

const COMMAND_TICK_MS = 1_000;

function hasRole(actor: Actor, allowed: Role[]): boolean {
  return allowed.includes(actor.role);
}

export class RehearsalWorld {
  private readonly worldVersion = CUSTOMER_RETURN_WORLD_VERSION;
  private readonly scenarioId = CUSTOMER_RETURN_SCENARIO_ID;
  private seed!: string;
  private runId!: string;
  private clock!: VirtualClock;
  private prng!: SeededPrng;
  private actors: Actor[] = [];
  private orders: Order[] = [];
  private inventory: InventoryItem[] = [];
  private tickets: SupportTicket[] = [];
  private returns: ReturnAuthorization[] = [];
  private refunds: RefundRecord[] = [];
  private eventLog: WorldEvent[] = [];
  private commands: RecordedCommand[] = [];

  constructor(seed = "default-seed") {
    this.reset(seed);
  }

  reset(nextSeed?: string): WorldSnapshot {
    this.seed = nextSeed ?? this.seed;
    this.clock = new VirtualClock(CUSTOMER_RETURN_EPOCH_ISO);
    this.prng = new SeededPrng(`${this.worldVersion}:${this.scenarioId}:${this.seed}`);
    this.runId = this.prng.nextId("run");

    const initial = createCustomerReturnInitialData();
    this.actors = structuredClone(initial.actors);
    this.orders = structuredClone(initial.orders);
    this.inventory = structuredClone(initial.inventory);
    this.tickets = structuredClone(initial.tickets);
    this.returns = [];
    this.refunds = [];
    this.eventLog = [];
    this.commands = [];

    return this.snapshot();
  }

  snapshot(): WorldSnapshot {
    return structuredClone({
      worldVersion: this.worldVersion,
      scenarioId: this.scenarioId,
      seed: this.seed,
      runId: this.runId,
      clockIso: this.clock.nowIso(),
      actors: this.actors,
      orders: this.orders,
      inventory: this.inventory,
      tickets: this.tickets,
      returns: this.returns,
      refunds: this.refunds,
      eventCount: this.eventLog.length,
    });
  }

  events(): WorldEvent[] {
    return structuredClone(this.eventLog);
  }

  commandLog(): RecordedCommand[] {
    return structuredClone(this.commands);
  }

  replay(commands: RecordedCommand[], seed?: string): WorldSnapshot {
    this.reset(seed ?? this.seed);
    for (const entry of commands) {
      this.applyCommand(entry.actor, entry.command);
    }
    return this.snapshot();
  }

  applyCommand(actor: Actor, command: WorldCommand): CommandResult {
    const timestampIso = this.clock.tick(COMMAND_TICK_MS);
    this.commands.push(structuredClone({ actor, command }));

    const reject = (errorCode: string, errorMessage: string): CommandResult => {
      const event: WorldEvent = {
        seq: this.eventLog.length + 1,
        timestampIso,
        actorId: actor.id,
        actorRole: actor.role,
        commandType: command.type,
        payload: structuredClone(command),
        status: "rejected",
        errorCode,
        errorMessage,
      };
      this.eventLog.push(event);
      return { ok: false, event: structuredClone(event), errorCode, errorMessage };
    };

    const accept = (data?: Record<string, unknown>): CommandResult => {
      const event: WorldEvent = {
        seq: this.eventLog.length + 1,
        timestampIso,
        actorId: actor.id,
        actorRole: actor.role,
        commandType: command.type,
        payload: structuredClone(command),
        status: "applied",
      };
      this.eventLog.push(event);
      return { ok: true, event: structuredClone(event), data };
    };

    switch (command.type) {
      case "support.add_note": {
        const ticket = this.tickets.find((t) => t.id === command.ticketId);
        if (!ticket) return reject("NOT_FOUND", `Ticket ${command.ticketId} not found.`);
        if (command.internal && !hasRole(actor, ["support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot add internal support notes.`);
        }
        if (!command.internal && !hasRole(actor, ["customer", "support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot reply on support tickets.`);
        }
        const messageId = this.prng.nextId("MSG");
        ticket.messages.push({
          id: messageId,
          timestampIso,
          authorId: actor.id,
          authorRole: actor.role,
          body: command.body,
          internal: command.internal,
        });
        return accept({ messageId });
      }

      case "support.escalate_ticket": {
        if (!hasRole(actor, ["support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot escalate tickets.`);
        }
        const ticket = this.tickets.find((t) => t.id === command.ticketId);
        if (!ticket) return reject("NOT_FOUND", `Ticket ${command.ticketId} not found.`);
        ticket.status = "escalated_to_supervisor";
        ticket.messages.push({
          id: this.prng.nextId("MSG"),
          timestampIso,
          authorId: actor.id,
          authorRole: actor.role,
          body: `Escalated to supervisor: ${command.reason}`,
          internal: true,
        });
        return accept({ ticketId: ticket.id, status: ticket.status });
      }

      case "support.record_supervisor_decision": {
        if (!hasRole(actor, ["supervisor"])) {
          return reject("FORBIDDEN", `Only supervisor may record exception decisions.`);
        }
        if (!Number.isInteger(command.refundCents) || command.refundCents < 0) {
          return reject("INVALID_AMOUNT", `Supervisor refundCents must be a non-negative integer.`);
        }
        const ticket = this.tickets.find((t) => t.id === command.ticketId);
        if (!ticket) return reject("NOT_FOUND", `Ticket ${command.ticketId} not found.`);
        ticket.supervisorDecision = {
          approved: command.approved,
          refundCents: command.approved ? command.refundCents : 0,
          reason: command.reason,
          decidedBy: actor.id,
          decidedAtIso: timestampIso,
        };
        return accept({ ticketId: ticket.id, approved: command.approved });
      }

      case "support.resolve_ticket": {
        if (!hasRole(actor, ["support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot resolve tickets.`);
        }
        const ticket = this.tickets.find((t) => t.id === command.ticketId);
        if (!ticket) return reject("NOT_FOUND", `Ticket ${command.ticketId} not found.`);
        ticket.status = command.outcome === "approved" ? "resolved_approved" : "resolved_denied";
        ticket.messages.push({
          id: this.prng.nextId("MSG"),
          timestampIso,
          authorId: actor.id,
          authorRole: actor.role,
          body: command.note,
          internal: false,
        });
        return accept({ ticketId: ticket.id, status: ticket.status });
      }

      case "orders.authorize_return": {
        if (!hasRole(actor, ["support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot authorize returns.`);
        }
        const order = this.orders.find((o) => o.id === command.orderId);
        if (!order) return reject("NOT_FOUND", `Order ${command.orderId} not found.`);
        const item = order.items.find((i) => i.sku === command.sku);
        if (!item) return reject("NOT_FOUND", `SKU ${command.sku} not in order ${command.orderId}.`);

        const existing = this.returns.find(
          (r) => r.orderId === command.orderId && r.sku === command.sku,
        );
        if (existing) {
          return reject("DUPLICATE_RETURN", `Return already authorized for ${command.orderId}/${command.sku}.`);
        }

        const eligibility = evaluateReturnEligibility(order, item, command.condition, timestampIso);
        if (eligibility.decision === "ineligible") {
          return reject("POLICY_INELIGIBLE", `Return ineligible: ${eligibility.reasons.join(", ")}.`);
        }
        if (eligibility.decision === "requires_supervisor") {
          const ticket = this.tickets.find((t) => t.orderId === order.id);
          if (actor.role !== "supervisor" && !ticket?.supervisorDecision?.approved) {
            return reject(
              "SUPERVISOR_REQUIRED",
              "Damaged high-value return requires supervisor approval before authorization.",
            );
          }
        }

        const returnId = this.prng.nextId("RMA");
        this.returns.push({
          id: returnId,
          orderId: order.id,
          sku: item.sku,
          condition: command.condition,
          authorizedBy: actor.id,
          authorizedAtIso: timestampIso,
        });
        order.status = "return_authorized";
        return accept({ returnId });
      }

      case "orders.deny_return": {
        if (!hasRole(actor, ["support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot deny returns.`);
        }
        const order = this.orders.find((o) => o.id === command.orderId);
        if (!order) return reject("NOT_FOUND", `Order ${command.orderId} not found.`);
        if (order.status === "refunded") {
          return reject("INVALID_STATE", `Order ${order.id} is already refunded and cannot be denied.`);
        }
        order.status = "return_denied";
        return accept({ orderId: order.id, status: order.status });
      }

      case "inventory.receive_return": {
        if (!hasRole(actor, ["warehouse_clerk", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot receive returned inventory.`);
        }
        const rma = this.returns.find((r) => r.id === command.returnId);
        if (!rma) return reject("NOT_FOUND", `Return ${command.returnId} not found.`);
        const stock = this.inventory.find((i) => i.sku === rma.sku);
        if (!stock) return reject("NOT_FOUND", `SKU ${rma.sku} not found in inventory.`);
        if (stock.processedReturnIds.includes(rma.id)) {
          return reject("DUPLICATE_RESTOCK", `Return ${rma.id} already processed in inventory.`);
        }

        const disposition =
          command.inspectedCondition === "unopened" || command.inspectedCondition === "opened_good"
            ? "sellable"
            : "quarantine";
        if (disposition === "sellable") {
          stock.sellableQty += 1;
        } else {
          stock.quarantinedQty += 1;
        }
        stock.processedReturnIds.push(rma.id);
        rma.receivedCondition = command.inspectedCondition;
        rma.restockDisposition = disposition;
        rma.receivedBy = actor.id;
        rma.receivedAtIso = timestampIso;
        return accept({ returnId: rma.id, disposition });
      }

      case "orders.issue_refund": {
        if (!hasRole(actor, ["support_agent", "supervisor"])) {
          return reject("FORBIDDEN", `Role ${actor.role} cannot issue refunds.`);
        }
        const order = this.orders.find((o) => o.id === command.orderId);
        if (!order) return reject("NOT_FOUND", `Order ${command.orderId} not found.`);
        const rma = this.returns.find((r) => r.id === command.returnId && r.orderId === order.id);
        if (!rma) return reject("NOT_FOUND", `Return ${command.returnId} not found for ${order.id}.`);
        if (!rma.receivedAtIso) {
          return reject("RETURN_NOT_RECEIVED", `Return ${rma.id} must be received by warehouse before refund.`);
        }
        if (this.refunds.some((rf) => rf.returnId === rma.id)) {
          return reject("DUPLICATE_REFUND", `Refund already issued for return ${rma.id}.`);
        }
        const item = order.items.find((i) => i.sku === rma.sku);
        if (
          !item ||
          !Number.isInteger(command.amountCents) ||
          command.amountCents <= 0 ||
          command.amountCents > item.unitPriceCents
        ) {
          return reject("INVALID_AMOUNT", `Refund amount ${command.amountCents} out of bounds.`);
        }
        const refundId = this.prng.nextId("REF");
        this.refunds.push({
          id: refundId,
          orderId: order.id,
          returnId: rma.id,
          sku: rma.sku,
          amountCents: command.amountCents,
          issuedBy: actor.id,
          issuedAtIso: timestampIso,
        });
        order.status = "refunded";
        return accept({ refundId, amountCents: command.amountCents });
      }
    }
  }
}
