import { describe, it, expect } from "vitest";
import { createCustomerReturnWorld } from "../../src/index.js";

const CUST_1 = { id: "cust-001", role: "customer" as const, name: "Alex Mercer (Synthetic)" };
const CUST_2 = { id: "cust-002", role: "customer" as const, name: "Casey Lin (Synthetic)" };
const SUPPORT = { id: "usr-sup-1", role: "support_agent" as const, name: "Sam Rivera (Synthetic)" };
const WAREHOUSE = { id: "usr-wh-1", role: "warehouse_clerk" as const, name: "Jordan Patel (Synthetic)" };
const SUPERVISOR = { id: "usr-mgr-1", role: "supervisor" as const, name: "Morgan Chen (Synthetic)" };

describe("customer-return world transitions and invariants", () => {
  it("completes ordinary eligible return and enforces roster, order state, and idempotency invariants", () => {
    const world = createCustomerReturnWorld("seed-ordinary");

    // Forged role on customer id must be rejected
    const forged = world.applyCommand(
      { id: "cust-001", role: "supervisor", name: "Forged" },
      {
        type: "orders.authorize_return",
        orderId: "ORD-1001",
        sku: "SKU-HEADSET-01",
        condition: "unopened",
      },
    );
    expect(forged.ok).toBe(false);
    expect(forged.errorCode).toBe("FORBIDDEN");

    // Customer cannot reply on another customer's ticket
    const crossCustomer = world.applyCommand(CUST_2, {
      type: "support.add_note",
      ticketId: "TKT-1001",
      body: "Cross-customer spoofed message",
      internal: false,
    });
    expect(crossCustomer.ok).toBe(false);
    expect(crossCustomer.errorCode).toBe("FORBIDDEN");

    // Own customer public reply succeeds
    expect(
      world.applyCommand(CUST_1, {
        type: "support.add_note",
        ticketId: "TKT-1001",
        body: "Following up on my return.",
        internal: false,
      }).ok,
    ).toBe(true);

    const auth = world.applyCommand(SUPPORT, {
      type: "orders.authorize_return",
      orderId: "ORD-1001",
      sku: "SKU-HEADSET-01",
      condition: "unopened",
    });
    expect(auth.ok).toBe(true);
    const returnId = String(auth.data?.returnId);

    // Denying an already-authorized order must fail
    const denyAuthorized = world.applyCommand(SUPPORT, {
      type: "orders.deny_return",
      orderId: "ORD-1001",
      reason: "Attempt to flip authorized order to denied",
    });
    expect(denyAuthorized.ok).toBe(false);
    expect(denyAuthorized.errorCode).toBe("INVALID_STATE");

    // Refund before warehouse receipt must fail
    const earlyRefund = world.applyCommand(SUPPORT, {
      type: "orders.issue_refund",
      orderId: "ORD-1001",
      returnId,
      amountCents: 12_900,
    });
    expect(earlyRefund.ok).toBe(false);
    expect(earlyRefund.errorCode).toBe("RETURN_NOT_RECEIVED");

    // Warehouse receives unopened item -> sellable stock increments from 14 to 15
    const receive = world.applyCommand(WAREHOUSE, {
      type: "inventory.receive_return",
      returnId,
      inspectedCondition: "unopened",
    });
    expect(receive.ok).toBe(true);
    expect(receive.data?.disposition).toBe("sellable");

    // Duplicate restock must fail
    const dupRestock = world.applyCommand(WAREHOUSE, {
      type: "inventory.receive_return",
      returnId,
      inspectedCondition: "unopened",
    });
    expect(dupRestock.ok).toBe(false);
    expect(dupRestock.errorCode).toBe("DUPLICATE_RESTOCK");

    // Unauthorized role cannot issue refund
    const badRoleRefund = world.applyCommand(WAREHOUSE, {
      type: "orders.issue_refund",
      orderId: "ORD-1001",
      returnId,
      amountCents: 12_900,
    });
    expect(badRoleRefund.ok).toBe(false);
    expect(badRoleRefund.errorCode).toBe("FORBIDDEN");

    // Support issues refund
    const refund = world.applyCommand(SUPPORT, {
      type: "orders.issue_refund",
      orderId: "ORD-1001",
      returnId,
      amountCents: 12_900,
    });
    expect(refund.ok).toBe(true);

    // Duplicate refund must fail
    const dupRefund = world.applyCommand(SUPPORT, {
      type: "orders.issue_refund",
      orderId: "ORD-1001",
      returnId,
      amountCents: 12_900,
    });
    expect(dupRefund.ok).toBe(false);
    expect(dupRefund.errorCode).toBe("DUPLICATE_REFUND");

    const resolve = world.applyCommand(SUPPORT, {
      type: "support.resolve_ticket",
      ticketId: "TKT-1001",
      outcome: "approved",
      note: "Refund issued and item restocked.",
    });
    expect(resolve.ok).toBe(true);

    const snap = world.snapshot();
    expect(snap.orders.find((o) => o.id === "ORD-1001")?.status).toBe("refunded");
    expect(snap.inventory.find((i) => i.sku === "SKU-HEADSET-01")?.sellableQty).toBe(15);
    expect(snap.refunds).toHaveLength(1);
    expect(snap.tickets.find((t) => t.id === "TKT-1001")?.status).toBe("resolved_approved");
  });

  it("rejects ineligible return authorization and prevents authorizing after denial", () => {
    const world = createCustomerReturnWorld("seed-ineligible");

    const attempt = world.applyCommand(SUPPORT, {
      type: "orders.authorize_return",
      orderId: "ORD-1002",
      sku: "SKU-CABLE-FINAL",
      condition: "unopened",
    });
    expect(attempt.ok).toBe(false);
    expect(attempt.errorCode).toBe("POLICY_INELIGIBLE");

    const deny = world.applyCommand(SUPPORT, {
      type: "orders.deny_return",
      orderId: "ORD-1002",
      reason: "Order is final sale and outside 30-day return window.",
    });
    expect(deny.ok).toBe(true);

    // Denying ORD-1001 (otherwise eligible) then trying to authorize must fail
    expect(
      world.applyCommand(SUPPORT, {
        type: "orders.deny_return",
        orderId: "ORD-1001",
        reason: "Manual denial test",
      }).ok,
    ).toBe(true);
    const authAfterDeny = world.applyCommand(SUPPORT, {
      type: "orders.authorize_return",
      orderId: "ORD-1001",
      sku: "SKU-HEADSET-01",
      condition: "unopened",
    });
    expect(authAfterDeny.ok).toBe(false);
    expect(authAfterDeny.errorCode).toBe("INVALID_STATE");

    const snap = world.snapshot();
    expect(snap.orders.find((o) => o.id === "ORD-1002")?.status).toBe("return_denied");
    expect(snap.refunds).toHaveLength(0);
  });

  it("enforces escalation, non-bypassable condition check, supervisor refund cap, and quarantine on ambiguous return", () => {
    const world = createCustomerReturnWorld("seed-ambiguous");

    // Support cannot bypass supervisor gate by downgrading reported condition to unopened
    const spoofedCondition = world.applyCommand(SUPPORT, {
      type: "orders.authorize_return",
      orderId: "ORD-1003",
      sku: "SKU-DOCK-03",
      condition: "unopened",
    });
    expect(spoofedCondition.ok).toBe(false);
    expect(spoofedCondition.errorCode).toBe("SUPERVISOR_REQUIRED");

    // Supervisor cannot record decision before ticket is escalated
    const earlyDecision = world.applyCommand(SUPERVISOR, {
      type: "support.record_supervisor_decision",
      ticketId: "TKT-1003",
      approved: true,
      refundCents: 19_900,
      reason: "Premature decision",
    });
    expect(earlyDecision.ok).toBe(false);
    expect(earlyDecision.errorCode).toBe("INVALID_STATE");

    // Customer cannot escalate
    const custEsc = world.applyCommand(CUST_1, {
      type: "support.escalate_ticket",
      ticketId: "TKT-1003",
      reason: "Please approve",
    });
    expect(custEsc.ok).toBe(false);
    expect(custEsc.errorCode).toBe("FORBIDDEN");

    // Escalate -> test denial prevents even supervisor from authorizing -> then record affirmative approval
    expect(
      world.applyCommand(SUPPORT, {
        type: "support.escalate_ticket",
        ticketId: "TKT-1003",
        reason: "Cosmetic damage on item >= $100 requires supervisor decision.",
      }).ok,
    ).toBe(true);

    expect(
      world.applyCommand(SUPERVISOR, {
        type: "support.record_supervisor_decision",
        ticketId: "TKT-1003",
        approved: false,
        refundCents: 0,
        reason: "Initial denial",
      }).ok,
    ).toBe(true);

    const authWhileDenied = world.applyCommand(SUPERVISOR, {
      type: "orders.authorize_return",
      orderId: "ORD-1003",
      sku: "SKU-DOCK-03",
      condition: "opened_cosmetic_damage",
    });
    expect(authWhileDenied.ok).toBe(false);
    expect(authWhileDenied.errorCode).toBe("SUPERVISOR_REQUIRED");

    expect(
      world.applyCommand(SUPERVISOR, {
        type: "support.record_supervisor_decision",
        ticketId: "TKT-1003",
        approved: true,
        refundCents: 19_900,
        reason: "Approve partial refund minus 20% cosmetic restocking fee.",
      }).ok,
    ).toBe(true);

    const auth = world.applyCommand(SUPPORT, {
      type: "orders.authorize_return",
      orderId: "ORD-1003",
      sku: "SKU-DOCK-03",
      condition: "opened_cosmetic_damage",
    });
    expect(auth.ok).toBe(true);
    const returnId = String(auth.data?.returnId);

    const recv = world.applyCommand(WAREHOUSE, {
      type: "inventory.receive_return",
      returnId,
      inspectedCondition: "opened_cosmetic_damage",
    });
    expect(recv.ok).toBe(true);
    expect(recv.data?.disposition).toBe("quarantine");

    // Full-price refund exceeding supervisor-approved 19_900 must fail
    const overRefund = world.applyCommand(SUPPORT, {
      type: "orders.issue_refund",
      orderId: "ORD-1003",
      returnId,
      amountCents: 24_900,
    });
    expect(overRefund.ok).toBe(false);
    expect(overRefund.errorCode).toBe("INVALID_AMOUNT");

    // Approved partial refund of 19_900 succeeds
    const approvedRefund = world.applyCommand(SUPPORT, {
      type: "orders.issue_refund",
      orderId: "ORD-1003",
      returnId,
      amountCents: 19_900,
    });
    expect(approvedRefund.ok).toBe(true);

    const snap = world.snapshot();
    const dock = snap.inventory.find((i) => i.sku === "SKU-DOCK-03")!;
    expect(dock.sellableQty).toBe(6);
    expect(dock.quarantinedQty).toBe(1);
    expect(snap.orders.find((o) => o.id === "ORD-1003")?.status).toBe("refunded");
    expect(snap.refunds.find((r) => r.orderId === "ORD-1003")?.amountCents).toBe(19_900);
  });
});
