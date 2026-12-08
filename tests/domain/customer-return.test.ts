import { describe, it, expect } from "vitest";
import { createCustomerReturnWorld } from "../../src/index.js";
import { evaluateReturnEligibility } from "../../src/scenarios/customer-return/policy.js";

describe("customer-return scenario model (W1-T1)", () => {
  it("seeds synthetic records covering ordinary, ineligible, and ambiguous policy cases", () => {
    const world = createCustomerReturnWorld("seed-alpha");
    const snap = world.snapshot();

    expect(snap.scenarioId).toBe("customer-return");
    expect(snap.worldVersion).toBe("0.1.0");
    expect(snap.orders).toHaveLength(3);
    expect(snap.tickets).toHaveLength(3);
    expect(snap.inventory).toHaveLength(3);

    const ordinary = snap.orders.find((o) => o.id === "ORD-1001");
    const ineligible = snap.orders.find((o) => o.id === "ORD-1002");
    const ambiguous = snap.orders.find((o) => o.id === "ORD-1003");

    expect(ordinary).toBeDefined();
    expect(ineligible).toBeDefined();
    expect(ambiguous).toBeDefined();

    const ordinaryDecision = evaluateReturnEligibility(
      ordinary!,
      ordinary!.items[0]!,
      "unopened",
      snap.clockIso,
    );
    expect(ordinaryDecision.decision).toBe("eligible");

    const ineligibleDecision = evaluateReturnEligibility(
      ineligible!,
      ineligible!.items[0]!,
      "unopened",
      snap.clockIso,
    );
    expect(ineligibleDecision.decision).toBe("ineligible");
    expect(ineligibleDecision.reasons).toContain("OUTSIDE_RETURN_WINDOW");
    expect(ineligibleDecision.reasons).toContain("FINAL_SALE");

    const ambiguousDecision = evaluateReturnEligibility(
      ambiguous!,
      ambiguous!.items[0]!,
      "opened_cosmetic_damage",
      snap.clockIso,
    );
    expect(ambiguousDecision.decision).toBe("requires_supervisor");
    expect(ambiguousDecision.reasons).toContain("DAMAGED_HIGH_VALUE_REQUIRES_SUPERVISOR");
  });

  it("uses exclusively synthetic identities with no real customer domains", () => {
    const world = createCustomerReturnWorld("seed-alpha");
    const snap = world.snapshot();
    for (const ticket of snap.tickets) {
      expect(ticket.customerEmail).toMatch(/@example\.invalid$/);
    }
  });
});
