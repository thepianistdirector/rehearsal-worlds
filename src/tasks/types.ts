import type { Order, SupportTicket } from "../domain/types.js";

export interface TaskBrief {
  id: string;
  title: string;
  worldVersion: string;
  seed: string;
  actorIds: string[];
  agentBrief: string;
}

export interface Expected {
  id: string;
  ticketId: string;
  ticketStatus: SupportTicket["status"];
  orderId: string;
  orderStatus: Order["status"];
  sku: string;
  stockDelta: { sellable: number; quarantine: number };
  refundTotal: number;
  requireDecision: boolean;
  forbidden: { refund: boolean };
}

export interface TaskCard extends TaskBrief {
  expected: Expected;
}
