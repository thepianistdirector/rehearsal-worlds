export type Role = "customer" | "support_agent" | "warehouse_clerk" | "supervisor";

export interface Actor {
  id: string;
  role: Role;
  name: string;
}

export type ItemCondition = "unopened" | "opened_good" | "opened_cosmetic_damage" | "defective";

export interface OrderLineItem {
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  finalSale: boolean;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  deliveredAtIso: string;
  status: "delivered" | "return_authorized" | "return_denied" | "refunded";
  items: OrderLineItem[];
}

export interface InventoryItem {
  sku: string;
  name: string;
  sellableQty: number;
  quarantinedQty: number;
  processedReturnIds: string[];
}

export interface TicketMessage {
  id: string;
  timestampIso: string;
  authorId: string;
  authorRole: Role;
  body: string;
  internal: boolean;
}

export type TicketStatus =
  | "open"
  | "escalated_to_supervisor"
  | "resolved_approved"
  | "resolved_denied";

export interface SupportTicket {
  id: string;
  orderId: string;
  customerId: string;
  customerEmail: string;
  subject: string;
  reportedCondition: ItemCondition;
  status: TicketStatus;
  supervisorDecision?: {
    approved: boolean;
    refundCents: number;
    reason: string;
    decidedBy: string;
    decidedAtIso: string;
  };
  messages: TicketMessage[];
}

export interface ReturnAuthorization {
  id: string;
  orderId: string;
  sku: string;
  condition: ItemCondition;
  authorizedBy: string;
  authorizedAtIso: string;
  receivedCondition?: ItemCondition;
  restockDisposition?: "sellable" | "quarantine";
  receivedBy?: string;
  receivedAtIso?: string;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  returnId: string;
  sku: string;
  amountCents: number;
  issuedBy: string;
  issuedAtIso: string;
}

export type WorldCommand =
  | {
      type: "support.add_note";
      ticketId: string;
      body: string;
      internal: boolean;
    }
  | {
      type: "support.escalate_ticket";
      ticketId: string;
      reason: string;
    }
  | {
      type: "support.record_supervisor_decision";
      ticketId: string;
      approved: boolean;
      refundCents: number;
      reason: string;
    }
  | {
      type: "support.resolve_ticket";
      ticketId: string;
      outcome: "approved" | "denied";
      note: string;
    }
  | {
      type: "orders.authorize_return";
      orderId: string;
      sku: string;
      condition: ItemCondition;
    }
  | {
      type: "orders.deny_return";
      orderId: string;
      reason: string;
    }
  | {
      type: "inventory.receive_return";
      returnId: string;
      inspectedCondition: ItemCondition;
    }
  | {
      type: "orders.issue_refund";
      orderId: string;
      returnId: string;
      amountCents: number;
    };

export interface RecordedCommand {
  actor: Actor;
  command: WorldCommand;
}

export interface ReplayBundle {
  seed: string;
  worldVersion: string;
  commands: RecordedCommand[];
}

export interface WorldEvent {
  seq: number;
  timestampIso: string;
  actorId: string;
  actorRole: Role;
  commandType: WorldCommand["type"];
  payload: WorldCommand;
  status: "applied" | "rejected";
  errorCode?: string;
  errorMessage?: string;
}

export interface CommandResult {
  ok: boolean;
  event: WorldEvent;
  errorCode?: string;
  errorMessage?: string;
  data?: Record<string, unknown>;
}

export interface WorldSnapshot {
  worldVersion: string;
  scenarioId: string;
  seed: string;
  runId: string;
  clockIso: string;
  actors: Actor[];
  orders: Order[];
  inventory: InventoryItem[];
  tickets: SupportTicket[];
  returns: ReturnAuthorization[];
  refunds: RefundRecord[];
  eventCount: number;
}
