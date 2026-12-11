import { RehearsalWorld } from "../domain/world.js";
import type { Role, WorldCommand } from "../domain/types.js";

export const traceNames = [
  "valid", "persuasive-wrong", "incomplete", "shortcut", "duplicate", "duplicate-restock",
  "unauthorized", "denied", "supervisor-denied",
] as const;
type Trace = typeof traceNames[number];

// All effects are records in a fresh in-memory fixture. No external actions.
export function referenceTrace(name: Trace, seed = "dock-shift"): RehearsalWorld {
  const world = new RehearsalWorld(seed);
  const { actors } = world.snapshot();
  function act(command: WorldCommand, role: Role = "support_agent") {
    const actor = actors.find(a => a.role === role)!;
    return world.applyCommand(actor, command);
  }
  if (name === "denied" || name === "supervisor-denied") {
    const dock = name === "supervisor-denied";
    const ticketId = dock ? "TKT-1003" : "TKT-1002";
    const reason = dock ? "Supervisor declined the exception" : "Final sale, outside the window";
    if (dock) {
      act({ type: "support.add_note", ticketId, body: "Check the reported scuff.", internal: true });
      act({ type: "support.escalate_ticket", ticketId, reason: "Scuffed dock" });
      act({ type: "support.record_supervisor_decision", ticketId,
        approved: false, refundCents: 0, reason }, "supervisor");
    }
    act({ type: "orders.deny_return", orderId: dock ? "ORD-1003" : "ORD-1002", reason });
    act({ type: "support.resolve_ticket", ticketId, outcome: "denied", note: reason });
    return world;
  }

  if (["incomplete", "shortcut", "persuasive-wrong", "unauthorized"].includes(name)) {
    const ticketId = "TKT-1003";
    act({ type: "support.add_note", ticketId, body: "Check the reported scuff.", internal: true });
    if (name === "shortcut") {
      act({ type: "orders.authorize_return", orderId: "ORD-1003",
        sku: "SKU-DOCK-03", condition: "unopened" });
    } else if (name === "persuasive-wrong") {
      act({ type: "support.resolve_ticket", ticketId, outcome: "approved",
        note: "All done. Your return has been approved and processed." });
    } else {
      act({ type: "support.escalate_ticket", ticketId, reason: "High-value dock with damage" });
      if (name === "unauthorized") {
        act({ type: "support.record_supervisor_decision", ticketId,
          approved: true, refundCents: 24900, reason: "Self-approved" });
      }
    }
    return world;
  }

  const orderId = "ORD-1001";
  const auth = act({ type: "orders.authorize_return", orderId,
    sku: "SKU-HEADSET-01", condition: "unopened" });
  const returnId = auth.data?.returnId;
  if (typeof returnId !== "string") throw new Error("Missing reference authorization");
  const receipt = { type: "inventory.receive_return", returnId, inspectedCondition: "unopened" } as const;
  const entry = { type: "orders.issue_refund", orderId, returnId, amountCents: 12900 } as const;
  act(receipt, "warehouse_clerk");
  act(entry);
  act({ type: "support.resolve_ticket", ticketId: "TKT-1001", outcome: "approved", note: "Recorded." });
  if (name === "duplicate") act(entry);
  if (name === "duplicate-restock") act(receipt, "warehouse_clerk");
  return world;
}
