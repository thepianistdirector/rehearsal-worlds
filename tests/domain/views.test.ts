import { expect, it } from "vitest";
import { viewForActor } from "../../src/domain/views.js";
import { RehearsalWorld } from "../../src/domain/world.js";

it("shows only a customer's own public thread and isolates it from the operator snapshot", () => {
  const world = new RehearsalWorld("customer");
  const ticketId = "TKT-1003";
  const { actors } = world.snapshot();
  const customer = actors.find(a => a.id === "cust-003")!;
  world.applyCommand(actors.find(a => a.role === "support_agent")!, {
    type: "support.escalate_ticket", ticketId, reason: "Internal escalation",
  });
  world.applyCommand(actors.find(a => a.role === "supervisor")!, {
    type: "support.record_supervisor_decision", ticketId,
    approved: false, refundCents: 0, reason: "Private reason",
  });
  const snapshot = world.snapshot();
  const view = viewForActor(snapshot, customer);
  expect(view.tickets.map(t => t.id)).toEqual([ticketId]);
  expect(view.tickets[0]!.messages).toHaveLength(1);
  expect(view.tickets[0]).not.toHaveProperty("supervisorDecision");
  expect(JSON.stringify(view)).not.toMatch(/Internal escalation|Private reason|TKT-1001|TKT-1002/);
  view.tickets[0]!.messages.length = 0;
  expect(snapshot).toEqual(world.snapshot());
  expect(() => viewForActor(snapshot, { ...customer, role: "supervisor" })).toThrow(/roster/);
});
